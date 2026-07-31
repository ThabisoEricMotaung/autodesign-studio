do $$ declare t text;
begin
  foreach t in array array['profiles','workspaces','workspace_members','brand_kits','projects','assets']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;

create policy profiles_select_own on public.profiles for select to authenticated
  using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy workspaces_select_members on public.workspaces for select to authenticated
  using (private.current_user_is_workspace_member(id, null));
create policy workspaces_insert_owner on public.workspaces for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy workspaces_update_admin on public.workspaces for update to authenticated
  using (private.current_user_is_workspace_member(id, array['owner','admin']::public.workspace_role[]))
  with check (
    private.current_user_is_workspace_member(id, array['owner','admin']::public.workspace_role[])
    and owner_id = (select owner_id from public.workspaces current_workspace where current_workspace.id = id)
  );
create policy workspaces_delete_owner on public.workspaces for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy workspace_members_select_members on public.workspace_members for select to authenticated
  using (private.current_user_is_workspace_member(workspace_id, null));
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
create policy workspace_members_update_admin on public.workspace_members for update to authenticated
  using (private.current_user_is_workspace_member(workspace_id, array['owner','admin']::public.workspace_role[]))
  with check (private.current_user_is_workspace_member(workspace_id, array['owner','admin']::public.workspace_role[]));
create policy workspace_members_delete_admin on public.workspace_members for delete to authenticated
  using (private.current_user_is_workspace_member(workspace_id, array['owner','admin']::public.workspace_role[]));

create policy brand_kits_select_members on public.brand_kits for select to authenticated
  using (private.current_user_is_workspace_member(workspace_id, null));
create policy brand_kits_insert_editors on public.brand_kits for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[])
    and (
      private.current_user_is_workspace_member(workspace_id, array['owner','admin']::public.workspace_role[])
      or not coalesce((select brand_locked from public.workspaces where id = workspace_id), true)
    )
  );
create policy brand_kits_update_editors on public.brand_kits for update to authenticated
  using (private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]))
  with check (
    private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[])
    and (
      private.current_user_is_workspace_member(workspace_id, array['owner','admin']::public.workspace_role[])
      or not coalesce((select brand_locked from public.workspaces where id = workspace_id), true)
    )
  );
create policy brand_kits_delete_admin on public.brand_kits for delete to authenticated
  using (private.current_user_is_workspace_member(workspace_id, array['owner','admin']::public.workspace_role[]));

create policy projects_select_members on public.projects for select to authenticated
  using (private.current_user_is_workspace_member(workspace_id, null));
create policy projects_insert_editors on public.projects for insert to authenticated
  with check (created_by = (select auth.uid()) and private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]));
create policy projects_update_editors on public.projects for update to authenticated
  using (private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]))
  with check (private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]));
create policy projects_delete_editors on public.projects for delete to authenticated
  using (private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]));

create policy assets_select_members on public.assets for select to authenticated
  using (private.current_user_is_workspace_member(workspace_id, null));
create policy assets_insert_editors on public.assets for insert to authenticated
  with check (uploaded_by = (select auth.uid()) and private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]));
create policy assets_update_editors on public.assets for update to authenticated
  using (private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]))
  with check (private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]));
create policy assets_delete_editors on public.assets for delete to authenticated
  using (private.current_user_is_workspace_member(workspace_id, array['owner','admin','editor']::public.workspace_role[]));

do $$ declare t text;
begin
  foreach t in array array['profiles','workspaces','workspace_members','brand_kits','projects','assets']
  loop execute format('revoke all on public.%I from anon; grant select, insert, update, delete on public.%I to authenticated', t, t); end loop;
end $$;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values
  ('brand-assets', 'brand-assets', false, 2097152, array['image/png','image/jpeg','image/webp','image/svg+xml']),
  ('project-assets', 'project-assets', false, 8388608, array['image/png','image/jpeg','image/webp']),
  ('exports', 'exports', false, 26214400, array['image/png','image/jpeg','application/pdf','application/zip'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy storage_workspace_read on storage.objects for select to authenticated
  using (
    bucket_id in ('brand-assets','project-assets','exports')
    and private.current_user_is_workspace_member((storage.foldername(name))[1]::uuid, null)
  );
create policy storage_workspace_insert on storage.objects for insert to authenticated
  with check (
    bucket_id in ('brand-assets','project-assets','exports')
    and owner_id = (select auth.uid()::text)
    and private.current_user_is_workspace_member((storage.foldername(name))[1]::uuid, array['owner','admin','editor']::public.workspace_role[])
  );
create policy storage_workspace_update on storage.objects for update to authenticated
  using (private.current_user_is_workspace_member((storage.foldername(name))[1]::uuid, array['owner','admin','editor']::public.workspace_role[]))
  with check (private.current_user_is_workspace_member((storage.foldername(name))[1]::uuid, array['owner','admin','editor']::public.workspace_role[]));
create policy storage_workspace_delete on storage.objects for delete to authenticated
  using (private.current_user_is_workspace_member((storage.foldername(name))[1]::uuid, array['owner','admin','editor']::public.workspace_role[]));

create or replace function private.protect_workspace_security_fields()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if new.owner_id <> old.owner_id or new.plan <> old.plan then
    raise exception 'WORKSPACE_SECURITY_FIELDS_IMMUTABLE';
  end if;
  return new;
end;
$$;
create trigger protect_workspace_security_fields before update on public.workspaces
for each row execute function private.protect_workspace_security_fields();

create or replace function private.protect_owner_membership()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then return old; end if;
  if old.role = 'owner' and (
    tg_op = 'DELETE' or new.role <> 'owner' or new.user_id <> old.user_id or new.workspace_id <> old.workspace_id
  ) then raise exception 'OWNER_MEMBERSHIP_IMMUTABLE'; end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
create trigger protect_owner_membership before update or delete on public.workspace_members
for each row execute function private.protect_owner_membership();

do $$ declare t text;
begin
  foreach t in array array['profiles','workspaces','workspace_members','brand_kits','projects']
  loop
    execute format('drop trigger if exists %I_touch_updated_at on public.%I', t, t);
    execute format('create trigger %I_touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()', t, t);
  end loop;
end $$;
