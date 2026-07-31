create or replace function private.protect_owner_membership()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then return old; end if;
  if old.role = 'owner' and (
    tg_op = 'DELETE'
    or new.role <> 'owner'
    or new.user_id <> old.user_id
    or new.workspace_id <> old.workspace_id
  ) then
    raise exception 'OWNER_MEMBERSHIP_IMMUTABLE';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
