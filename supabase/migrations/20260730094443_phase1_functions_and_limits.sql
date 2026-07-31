create or replace function private.current_user_is_workspace_member(
  target_workspace_id uuid,
  allowed_roles public.workspace_role[] default null
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.workspace_members wm
      where wm.workspace_id = target_workspace_id
        and wm.user_id = (select auth.uid())
        and wm.invite_status = 'active'
        and (allowed_roles is null or wm.role = any(allowed_roles))
    );
$$;

revoke all on function private.current_user_is_workspace_member(uuid, public.workspace_role[]) from public, anon;
grant execute on function private.current_user_is_workspace_member(uuid, public.workspace_role[]) to authenticated;

create or replace function private.current_user_owns_workspace(target_workspace_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1 from public.workspaces workspace
      where workspace.id = target_workspace_id
        and workspace.owner_id = (select auth.uid())
    );
$$;
revoke all on function private.current_user_owns_workspace(uuid) from public, anon;
grant execute on function private.current_user_owns_workspace(uuid) to authenticated;

create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, public
as $$
begin
  insert into public.profiles(id, email, display_name)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '')
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = coalesce(public.profiles.display_name, excluded.display_name),
        updated_at = now();
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update of email on auth.users
  for each row execute function private.handle_new_user();

create or replace function private.enforce_workspace_owner_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare owned_count integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.owner_id::text, 18020));
  select count(*) into owned_count
  from public.workspaces
  where owner_id = new.owner_id and archived_at is null;
  if owned_count >= 20 then
    raise exception using errcode = 'P0001', message = 'WORKSPACE_LIMIT_REACHED';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_workspace_owner_limit() from public, anon, authenticated;
drop trigger if exists enforce_workspace_owner_limit on public.workspaces;
create trigger enforce_workspace_owner_limit
  before insert on public.workspaces
  for each row execute function private.enforce_workspace_owner_limit();

create or replace function private.enforce_brand_kit_limit()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare workspace_plan public.plan_tier;
declare kit_limit integer;
declare kit_count integer;
begin
  if new.archived_at is not null then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.workspace_id::text, 18021));
  select plan into workspace_plan from public.workspaces where id = new.workspace_id;
  kit_limit := case workspace_plan when 'free' then 1 when 'creator' then 3 when 'business' then 10 end;
  select count(*) into kit_count
  from public.brand_kits
  where workspace_id = new.workspace_id
    and archived_at is null
    and (tg_op = 'INSERT' or id <> new.id);
  if kit_count >= kit_limit then
    raise exception using errcode = 'P0001', message = 'BRAND_KIT_LIMIT_REACHED';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_brand_kit_limit() from public, anon, authenticated;
drop trigger if exists enforce_brand_kit_limit on public.brand_kits;
create trigger enforce_brand_kit_limit
  before insert or update of archived_at, workspace_id on public.brand_kits
  for each row execute function private.enforce_brand_kit_limit();

create or replace function public.create_workspace_with_brand_kit(
  workspace_name text,
  workspace_description text default '',
  workspace_industry text default 'general',
  workspace_colour text default '#0891b2',
  workspace_emoji text default '',
  brand_business_name text default null,
  brand_primary_colour text default '#0891b2',
  brand_secondary_colour text default '#06b6d4',
  brand_accent_colour text default '#00d9ff',
  brand_font_style text default 'modern',
  brand_tone text default null,
  brand_visual_style text default null
)
returns table(workspace_id uuid, brand_kit_id uuid)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare current_user_id uuid := (select auth.uid());
declare new_workspace_id uuid;
declare new_brand_kit_id uuid;
begin
  if current_user_id is null then raise exception 'AUTH_REQUIRED'; end if;
  new_workspace_id := gen_random_uuid();
  insert into public.workspaces(id, owner_id, name, description, industry, colour, emoji)
  values (new_workspace_id, current_user_id, trim(workspace_name), coalesce(workspace_description, ''), coalesce(workspace_industry, 'general'), workspace_colour, coalesce(workspace_emoji, ''));

  insert into public.workspace_members(workspace_id, user_id, role, invite_status)
  values (new_workspace_id, current_user_id, 'owner', 'active');

  if nullif(trim(coalesce(brand_business_name, '')), '') is not null then
    insert into public.brand_kits(
      workspace_id, created_by, business_name, primary_colour, secondary_colour,
      accent_colour, font_style, tone, visual_style, is_active
    ) values (
      new_workspace_id, current_user_id, trim(brand_business_name), brand_primary_colour,
      brand_secondary_colour, brand_accent_colour, brand_font_style,
      brand_tone, brand_visual_style, true
    ) returning id into new_brand_kit_id;
  end if;

  update public.profiles
  set default_workspace_id = coalesce(default_workspace_id, new_workspace_id)
  where id = current_user_id;

  return query select new_workspace_id, new_brand_kit_id;
end;
$$;

revoke all on function public.create_workspace_with_brand_kit(text,text,text,text,text,text,text,text,text,text,text,text) from public, anon;
grant execute on function public.create_workspace_with_brand_kit(text,text,text,text,text,text,text,text,text,text,text,text) to authenticated;

