begin;

-- Run through Supabase CLI against an isolated local/test database.
-- The test harness supplies these JWT subjects after creating Auth users.
select plan(11);

select has_table('public', 'workspaces', 'workspaces exists');
select has_table('public', 'brand_kits', 'brand_kits exists');
select has_table('public', 'projects', 'projects exists');
select has_table('public', 'assets', 'assets exists');
select ok(
  to_regprocedure('private.current_user_is_workspace_member(uuid,public.workspace_role[])') is not null,
  'membership helper exists'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.brand_kits'::regclass),
  'brand_kits RLS is active'
);
select col_is_fk('public', 'projects', 'brand_kit_id', 'projects enforce a Brand Kit FK');
select has_index('public', 'brand_kits', 'brand_kits_one_active_per_workspace', 'one active kit per workspace');
select has_table('public', 'brand_facts', 'brand_facts exists');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.brand_facts'::regclass),
  'brand_facts RLS is active'
);
select col_is_fk('public', 'brand_facts', 'brand_kit_id', 'brand_facts belongs to a Brand Kit');

select * from finish();
rollback;
