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
security invoker
set search_path = pg_catalog, public
as $$
declare
  current_user_id uuid := (select auth.uid());
  new_workspace_id uuid;
  new_brand_kit_id uuid;
begin
  if current_user_id is null then raise exception 'AUTHENTICATION_REQUIRED'; end if;
  if nullif(trim(workspace_name), '') is null then raise exception 'WORKSPACE_NAME_REQUIRED'; end if;

  new_workspace_id := gen_random_uuid();
  insert into public.workspaces(id, owner_id, name, description, industry, colour, emoji)
  values(new_workspace_id, current_user_id, trim(workspace_name), coalesce(workspace_description,''), coalesce(workspace_industry,'general'), coalesce(workspace_colour,'#0891b2'), coalesce(workspace_emoji,''));

  insert into public.workspace_members(workspace_id, user_id, role, invite_status)
  values(new_workspace_id, current_user_id, 'owner', 'active');

  if nullif(trim(brand_business_name), '') is not null then
    insert into public.brand_kits(
      workspace_id, created_by, business_name, primary_colour, secondary_colour,
      accent_colour, font_style, tone, visual_style, is_active
    ) values (
      new_workspace_id, current_user_id, trim(brand_business_name),
      coalesce(brand_primary_colour,'#0891b2'), coalesce(brand_secondary_colour,'#06b6d4'),
      coalesce(brand_accent_colour,'#00d9ff'), coalesce(brand_font_style,'modern'),
      brand_tone, brand_visual_style, true
    ) returning id into new_brand_kit_id;
  end if;

  update public.profiles
  set default_workspace_id = coalesce(default_workspace_id, new_workspace_id)
  where id = current_user_id;

  return query select new_workspace_id, new_brand_kit_id;
end;
$$;

create or replace function private.current_user_owns_workspace(target_workspace_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public as $$
  select (select auth.uid()) is not null
    and exists (
      select 1 from public.workspaces workspace
      where workspace.id = target_workspace_id
        and workspace.owner_id = (select auth.uid())
    );
$$;
revoke all on function private.current_user_owns_workspace(uuid) from public, anon;
grant execute on function private.current_user_owns_workspace(uuid) to authenticated;

drop policy if exists workspace_members_insert_admin on public.workspace_members;
create policy workspace_members_insert_admin on public.workspace_members for insert to authenticated
  with check (
    private.current_user_is_workspace_member(workspace_id, array['owner','admin']::public.workspace_role[])
    or (
      user_id = (select auth.uid())
      and role = 'owner'
      and invite_status = 'active'
      and private.current_user_owns_workspace(workspace_id)
    )
  );

create index if not exists profiles_default_workspace_idx
  on public.profiles(default_workspace_id) where default_workspace_id is not null;
create index if not exists workspace_members_invited_by_idx
  on public.workspace_members(invited_by) where invited_by is not null;
create index if not exists brand_kits_created_by_idx on public.brand_kits(created_by);
create index if not exists projects_workspace_brand_kit_idx
  on public.projects(workspace_id, brand_kit_id) where brand_kit_id is not null;
create index if not exists projects_created_by_idx on public.projects(created_by);
create index if not exists assets_workspace_brand_kit_idx
  on public.assets(workspace_id, brand_kit_id) where brand_kit_id is not null;
create index if not exists assets_uploaded_by_idx on public.assets(uploaded_by);
