alter table public.workspaces
  add column if not exists professional_profiles jsonb not null default '{}'::jsonb;

alter table public.workspaces
  drop constraint if exists workspaces_professional_profiles_object;
alter table public.workspaces
  add constraint workspaces_professional_profiles_object
  check (jsonb_typeof(professional_profiles) = 'object');
