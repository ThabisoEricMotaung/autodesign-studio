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
