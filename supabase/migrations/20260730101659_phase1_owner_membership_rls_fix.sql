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
