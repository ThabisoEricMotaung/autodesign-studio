create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

do $$ begin
  create type public.workspace_role as enum ('owner', 'admin', 'editor', 'viewer', 'client');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.invite_status as enum ('pending', 'active', 'declined', 'revoked');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.plan_tier as enum ('free', 'creator', 'business');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.project_status as enum ('draft', 'ready', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.asset_kind as enum ('logo', 'source_upload', 'generated_image', 'export', 'thumbnail', 'supporting_image');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  avatar_path text,
  default_workspace_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  industry text not null default 'general',
  logo_path text,
  colour text not null default '#0891b2' check (colour ~ '^#[0-9A-Fa-f]{6}$'),
  emoji text not null default '',
  plan public.plan_tier not null default 'free',
  allow_client_view boolean not null default false,
  require_approvals boolean not null default false,
  brand_locked boolean not null default false,
  professional_profiles jsonb not null default '{}'::jsonb
    check (jsonb_typeof(professional_profiles) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

alter table public.profiles
  drop constraint if exists profiles_default_workspace_id_fkey;
alter table public.profiles
  add constraint profiles_default_workspace_id_fkey
  foreign key (default_workspace_id) references public.workspaces(id) on delete set null;

create table if not exists public.workspace_members (
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.workspace_role not null,
  invite_status public.invite_status not null default 'active',
  invited_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create table if not exists public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  business_name text not null check (char_length(business_name) between 1 and 120),
  tagline text,
  industry text,
  primary_colour text not null default '#0891b2' check (primary_colour ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_colour text not null default '#06b6d4' check (secondary_colour ~ '^#[0-9A-Fa-f]{6}$'),
  accent_colour text not null default '#00d9ff' check (accent_colour ~ '^#[0-9A-Fa-f]{6}$'),
  font_style text not null default 'modern',
  tone text,
  visual_style text,
  logo_path text,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create unique index if not exists brand_kits_one_active_per_workspace
  on public.brand_kits (workspace_id)
  where is_active and archived_at is null;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  brand_kit_id uuid,
  name text not null check (char_length(name) between 1 and 160),
  design_type text not null default 'flyer',
  template text not null default 'default',
  status public.project_status not null default 'draft',
  snapshot_version integer not null default 1 check (snapshot_version > 0),
  snapshot jsonb not null default '{}'::jsonb,
  generator_context jsonb not null default '{}'::jsonb,
  thumbnail_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz
);

create unique index if not exists brand_kits_workspace_id_id_key
  on public.brand_kits(workspace_id, id);

-- Recreate after the referenced unique key exists on fresh databases.
do $$ begin
  alter table public.projects drop constraint if exists projects_brand_kit_workspace_fk;
  alter table public.projects add constraint projects_brand_kit_workspace_fk
    foreign key (workspace_id, brand_kit_id)
    references public.brand_kits(workspace_id, id);
end $$;

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  brand_kit_id uuid,
  uploaded_by uuid references public.profiles(id) on delete set null,
  kind public.asset_kind not null,
  storage_bucket text not null check (storage_bucket in ('brand-assets', 'project-assets', 'exports')),
  storage_path text not null,
  original_filename text,
  mime_type text not null,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  source_prompt text,
  provider text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (storage_bucket, storage_path),
  constraint assets_brand_kit_workspace_fk
    foreign key (workspace_id, brand_kit_id)
    references public.brand_kits(workspace_id, id)
);

create index if not exists workspace_members_user_idx on public.workspace_members(user_id, invite_status);
create index if not exists workspaces_owner_idx on public.workspaces(owner_id) where archived_at is null;
create index if not exists brand_kits_workspace_idx on public.brand_kits(workspace_id, updated_at desc) where archived_at is null;
create index if not exists projects_workspace_idx on public.projects(workspace_id, updated_at desc) where archived_at is null;
create index if not exists assets_workspace_idx on public.assets(workspace_id, created_at desc);
create index if not exists assets_project_idx on public.assets(project_id) where project_id is not null;

