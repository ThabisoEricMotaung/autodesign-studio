create table public.brand_facts (
  brand_kit_id uuid primary key references public.brand_kits(id) on delete cascade,
  workspace_id uuid not null,
  factual_summary text not null,
  approved_claims jsonb not null default '[]'::jsonb
    check (jsonb_typeof(approved_claims) = 'array'),
  prohibited_claims jsonb not null default '[]'::jsonb
    check (jsonb_typeof(prohibited_claims) = 'array'),
  terminology_rules jsonb not null default '[]'::jsonb
    check (jsonb_typeof(terminology_rules) = 'array'),
  evidence_requirements jsonb not null default '[]'::jsonb
    check (jsonb_typeof(evidence_requirements) = 'array'),
  default_disclosures jsonb not null default '[]'::jsonb
    check (jsonb_typeof(default_disclosures) = 'array'),
  version integer not null default 1 check (version > 0),
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint brand_facts_brand_kit_workspace_fk
    foreign key (workspace_id, brand_kit_id)
    references public.brand_kits(workspace_id, id)
);

create index brand_facts_workspace_idx on public.brand_facts(workspace_id);

alter table public.brand_facts enable row level security;

create policy brand_facts_select_members on public.brand_facts for select to authenticated
  using (private.current_user_is_workspace_member(workspace_id, null));

create policy brand_facts_insert_editors on public.brand_facts for insert to authenticated
  with check (
    private.current_user_is_workspace_member(
      workspace_id,
      array['owner','admin','editor']::public.workspace_role[]
    )
    and (
      private.current_user_is_workspace_member(
        workspace_id,
        array['owner','admin']::public.workspace_role[]
      )
      or not coalesce(
        (select brand_locked from public.workspaces where id = workspace_id),
        true
      )
    )
  );

create policy brand_facts_update_editors on public.brand_facts for update to authenticated
  using (
    private.current_user_is_workspace_member(
      workspace_id,
      array['owner','admin','editor']::public.workspace_role[]
    )
  )
  with check (
    private.current_user_is_workspace_member(
      workspace_id,
      array['owner','admin','editor']::public.workspace_role[]
    )
    and (
      private.current_user_is_workspace_member(
        workspace_id,
        array['owner','admin']::public.workspace_role[]
      )
      or not coalesce(
        (select brand_locked from public.workspaces where id = workspace_id),
        true
      )
    )
  );

create policy brand_facts_delete_admin on public.brand_facts for delete to authenticated
  using (
    private.current_user_is_workspace_member(
      workspace_id,
      array['owner','admin']::public.workspace_role[]
    )
  );

revoke all on public.brand_facts from anon;
grant select, insert, update, delete on public.brand_facts to authenticated;

create trigger brand_facts_touch_updated_at
before update on public.brand_facts
for each row execute function private.touch_updated_at();
