# AutoDesign Studio Data Architecture

This document prepares AutoDesign Studio for real user accounts, secure multi-tenant data storage, generated asset storage, and future paid plans.

Current prototype storage remains unchanged. The app should continue using the existing localStorage modules until a Supabase integration is implemented behind a feature flag or dedicated data access layer.

## Recommended Stack

- Supabase Auth for account creation, sign-in, password reset, and session management.
- Supabase Postgres for relational app data.
- Supabase Storage for brand logos, imported images, generated assets, and exports.
- Supabase Row Level Security for per-user and per-workspace isolation.
- Next.js route handlers for server-side OpenAI calls, file validation, usage accounting, and privileged service-role operations.

## Design Principles

- Treat `auth.users` as the source of authentication truth.
- Keep app profile data in `public.profiles`, keyed by `auth.users.id`.
- Scope user-created objects to `workspace_id` wherever possible.
- Use `workspace_members` for access checks instead of duplicating permissions across every table.
- Store only asset metadata in Postgres. Store binary files in Supabase Storage.
- Keep OpenAI keys, service-role keys, and billing webhooks server-side only.
- Keep localStorage prototype paths intact until the migration is ready.

## Entity Overview

### `profiles`

Stores non-sensitive user metadata mirrored from Supabase Auth.

Key fields:
- `id`: UUID, references `auth.users(id)`.
- `email`: auth email snapshot for display and support.
- `display_name`: user-visible name.
- `avatar_url`: optional profile image.
- `default_workspace_id`: optional current workspace.
- `subscription_tier`: future billing tier such as `free`, `pro`, `team`.
- `generation_credits_balance`: cached credit balance for quick UI display.
- `usage_count_month`: rolling usage counter.

### `workspaces`

Top-level collaboration and billing scope.

Key fields:
- `id`: UUID primary key.
- `owner_id`: profile/user that created and owns the workspace.
- `name`, `description`, `industry`, `color`, `emoji`.
- `logo_asset_id`: optional generated/uploaded asset used as the workspace logo.
- `settings`: JSONB for workspace-level product settings.
- `subscription_tier`, `generation_credits_balance`, `export_limit_month`, `usage_count_month`.

### `workspace_members`

Membership and role table for workspace access.

Key fields:
- `workspace_id`.
- `user_id`.
- `role`: `owner`, `admin`, `editor`, `viewer`, or `client`.
- `invite_status`: `active`, `pending`, `declined`.
- Unique pair: `(workspace_id, user_id)`.

### `brand_kits`

Reusable brand systems scoped to a workspace.

Key fields:
- `workspace_id`.
- `created_by`.
- `business_name`, `tagline`, `industry`.
- `primary_color`, `secondary_color`, `accent_color`.
- `font_style`, `tone`, `visual_style`.
- `logo_asset_id`: references `generated_assets`.
- `is_active`: optional workspace-level active marker.

### `projects`

Saved design/editor state.

Key fields:
- `workspace_id`.
- `created_by`.
- `brand_kit_id`.
- `name`, `design_type`, `template`.
- `snapshot`: JSONB editor state.
- `generator_context`: JSONB prompt and generation inputs.
- `status`: `draft`, `ready`, `archived`, or `deleted`.

### `generated_assets`

Metadata for uploaded, imported, AI-generated, and exported files.

Key fields:
- `workspace_id`.
- `project_id`.
- `created_by`.
- `asset_type`: `logo`, `source_upload`, `generated_image`, `export`, `thumbnail`, `supporting_image`.
- `storage_bucket`, `storage_path`.
- `mime_type`, `file_size_bytes`, dimensions.
- `source_prompt`, `provider`, `provider_asset_id`.
- `moderation_status`.

### `content_calendars`

Campaign calendar parent record.

Key fields:
- `workspace_id`.
- `created_by`.
- `brand_kit_id`.
- `title`, `campaign_goal`, `campaign_type`.
- `start_date`, `end_date`, `timezone`.
- `strategy_context`: JSONB.

### `campaign_items`

Individual posts/tasks inside a calendar.

Key fields:
- `calendar_id`.
- `workspace_id`.
- `project_id`: optional design generated from the item.
- `scheduled_for`, `platform`, `content_type`, `format`.
- `headline`, `caption`, `cta`, `hashtags`.
- `visual_theme`, `image_prompt`, `promotional_angle`.
- `status`: `idea`, `draft`, `approved`, `scheduled`, `published`, `archived`.

### `exports`

Export records for billing, download history, and auditability.

Key fields:
- `workspace_id`.
- `project_id`.
- `asset_id`.
- `created_by`.
- `export_format`, `width`, `height`.
- `status`, `download_count`.

## Relationships

- A user has one `profile`.
- A user can own many `workspaces`.
- A workspace has many `workspace_members`.
- A workspace has many `brand_kits`.
- A workspace has many `projects`.
- A project can belong to one brand kit.
- A project has many `generated_assets`.
- A workspace has many `content_calendars`.
- A content calendar has many `campaign_items`.
- A campaign item can produce or link to a project.
- A project can have many `exports`.
- Exports reference generated asset metadata for stored files.

## Security Requirements

- Users can only read or write their own profile.
- Users can only access workspaces where they are active members.
- Workspace owners/admins manage workspace settings and members.
- Editors can create and update projects, brand kits, calendars, campaign items, and assets.
- Viewers/clients can read assigned workspace data but should not create or mutate records unless explicitly allowed.
- OpenAI API keys remain server-side in environment variables.
- Supabase service-role key remains server-side only and is never bundled into client code.
- All OpenAI calls go through Next.js route handlers.
- File uploads are validated server-side for MIME type, extension, size, and image dimensions.
- Generated assets are stored in private buckets unless a public share/export flow is explicitly created.
- Storage paths must include workspace and object IDs to simplify RLS and cleanup.
- User prompts and uploaded files may be sent to AI providers only after clear user consent in product copy.
- Soft deletion is preferred for user-facing recovery; hard deletion should be available for privacy deletion requests.

## Access Model

Workspace access should use membership checks:

- `owner`: full workspace control, billing, member management, deletion.
- `admin`: workspace settings, member invites, all content operations.
- `editor`: create/update projects, brand kits, calendars, campaign items, and generated assets.
- `viewer`: read workspace content.
- `client`: read approved/shared content only in future client portal flows.

For the first production version, treat `client` like `viewer` until project-level sharing is implemented.

## Storage Bucket Plan

Use private buckets by default:

- `brand-assets`
  - Logos, brand imagery, reusable visual assets.
  - Path: `{workspace_id}/brand-kits/{brand_kit_id}/{asset_id}.{ext}`.
- `project-assets`
  - Imported images, generated images, support images, thumbnails.
  - Path: `{workspace_id}/projects/{project_id}/{asset_id}.{ext}`.
- `exports`
  - User exports such as PNG, JPEG, PDF, or campaign bundles.
  - Path: `{workspace_id}/exports/{project_id}/{export_id}.{ext}`.
- `avatars`
  - Optional user profile avatars.
  - Path: `{user_id}/{asset_id}.{ext}`.

Storage rules:

- Prefer signed URLs for reads.
- Do not store base64 data URLs in production records.
- Store original filename only when needed, and sanitize it.
- Enforce max upload sizes by asset type.
- Consider virus/malware scanning before enabling arbitrary file uploads.
- Clean up orphaned storage objects when records are deleted.

Recommended initial limits:

- Logo: 2 MB, PNG/JPEG/WebP/SVG if sanitized.
- Imported source image: 8 MB, PNG/JPEG/WebP.
- Generated image: controlled by server output.
- Export: 25 MB per file.

## Billing and Usage Hooks

Billing should be designed into the data model even before payments are enabled.

Useful fields:

- `profiles.subscription_tier`
- `profiles.usage_count_month`
- `profiles.generation_credits_balance`
- `workspaces.subscription_tier`
- `workspaces.usage_count_month`
- `workspaces.generation_credits_balance`
- `workspaces.export_limit_month`
- `generated_assets.credit_cost`
- `exports.credit_cost`

Future tables to add when billing is implemented:

- `subscriptions`
  - `workspace_id`, `provider`, `provider_customer_id`, `provider_subscription_id`, `tier`, `status`, period dates.
- `usage_events`
  - Immutable audit stream for generations, exports, uploads, and billing-relevant actions.
- `credit_ledger`
  - Credit grants, spends, refunds, expirations, and manual adjustments.

Recommended enforcement:

- Check credits in server route handlers before generation.
- Spend credits in the same transaction that creates the generated asset record.
- Record export usage when an export job starts or completes.
- Keep webhook handlers idempotent using provider event IDs.

## Migration-Ready SQL Draft

This SQL is a first draft for a Supabase migration. It is intentionally explicit and conservative. Review naming, indexes, and role permissions before running in production.

```sql
-- Enable UUID generation.
create extension if not exists pgcrypto;

-- Enumerations.
create type public.workspace_role as enum ('owner', 'admin', 'editor', 'viewer', 'client');
create type public.invite_status as enum ('active', 'pending', 'declined');
create type public.project_status as enum ('draft', 'ready', 'archived', 'deleted');
create type public.asset_type as enum (
  'logo',
  'source_upload',
  'generated_image',
  'supporting_image',
  'thumbnail',
  'export'
);
create type public.moderation_status as enum ('pending', 'approved', 'rejected', 'flagged');
create type public.campaign_item_status as enum (
  'idea',
  'draft',
  'approved',
  'scheduled',
  'published',
  'archived'
);
create type public.export_status as enum ('queued', 'processing', 'completed', 'failed', 'deleted');

-- Timestamp helper.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Profiles mirror safe auth metadata.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  display_name text,
  avatar_url text,
  default_workspace_id uuid,
  subscription_tier text not null default 'free',
  usage_count_month integer not null default 0 check (usage_count_month >= 0),
  generation_credits_balance integer not null default 0 check (generation_credits_balance >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  industry text not null default 'general',
  color text not null default '#0891b2',
  emoji text not null default '',
  logo_asset_id uuid,
  settings jsonb not null default '{}'::jsonb,
  subscription_tier text not null default 'free',
  usage_count_month integer not null default 0 check (usage_count_month >= 0),
  generation_credits_balance integer not null default 0 check (generation_credits_balance >= 0),
  export_limit_month integer not null default 20 check (export_limit_month >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add constraint profiles_default_workspace_fk
  foreign key (default_workspace_id) references public.workspaces(id) on delete set null;

create table public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.workspace_role not null default 'viewer',
  invite_status public.invite_status not null default 'active',
  invited_by uuid references public.profiles(id) on delete set null,
  added_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, user_id)
);

create table public.brand_kits (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  business_name text not null check (char_length(business_name) between 1 and 120),
  tagline text,
  industry text,
  primary_color text not null default '#0891b2',
  secondary_color text not null default '#06b6d4',
  accent_color text not null default '#00d9ff',
  font_style text not null default 'modern',
  tone text,
  visual_style text,
  logo_asset_id uuid,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  brand_kit_id uuid references public.brand_kits(id) on delete set null,
  name text not null check (char_length(name) between 1 and 160),
  design_type text not null default 'flyer',
  template text not null default 'default',
  snapshot jsonb not null default '{}'::jsonb,
  generator_context jsonb not null default '{}'::jsonb,
  status public.project_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.generated_assets (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  asset_type public.asset_type not null,
  storage_bucket text not null,
  storage_path text not null,
  original_filename text,
  mime_type text not null,
  file_size_bytes bigint check (file_size_bytes is null or file_size_bytes >= 0),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  source_prompt text,
  provider text,
  provider_asset_id text,
  credit_cost integer not null default 0 check (credit_cost >= 0),
  moderation_status public.moderation_status not null default 'pending',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (storage_bucket, storage_path)
);

alter table public.workspaces
  add constraint workspaces_logo_asset_fk
  foreign key (logo_asset_id) references public.generated_assets(id) on delete set null;

alter table public.brand_kits
  add constraint brand_kits_logo_asset_fk
  foreign key (logo_asset_id) references public.generated_assets(id) on delete set null;

create table public.content_calendars (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  created_by uuid references public.profiles(id) on delete set null,
  brand_kit_id uuid references public.brand_kits(id) on delete set null,
  title text not null check (char_length(title) between 1 and 160),
  campaign_goal text not null default 'brand-awareness',
  campaign_type text not null default 'recurring',
  start_date date not null,
  end_date date,
  timezone text not null default 'Africa/Johannesburg',
  strategy_context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.campaign_items (
  id uuid primary key default gen_random_uuid(),
  calendar_id uuid not null references public.content_calendars(id) on delete cascade,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  scheduled_for timestamptz,
  platform text not null,
  content_type text not null,
  format text,
  headline text,
  caption text,
  cta text,
  hashtags text[] not null default array[]::text[],
  visual_theme text,
  image_prompt text,
  promotional_angle text,
  status public.campaign_item_status not null default 'idea',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.exports (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  asset_id uuid references public.generated_assets(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  export_format text not null,
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  status public.export_status not null default 'queued',
  credit_cost integer not null default 0 check (credit_cost >= 0),
  download_count integer not null default 0 check (download_count >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Indexes.
create index profiles_email_idx on public.profiles (lower(email));
create index workspaces_owner_id_idx on public.workspaces (owner_id);
create index workspace_members_user_id_idx on public.workspace_members (user_id);
create index workspace_members_workspace_id_idx on public.workspace_members (workspace_id);
create index brand_kits_workspace_id_idx on public.brand_kits (workspace_id);
create index projects_workspace_id_updated_at_idx on public.projects (workspace_id, updated_at desc);
create index generated_assets_workspace_id_idx on public.generated_assets (workspace_id);
create index generated_assets_project_id_idx on public.generated_assets (project_id);
create index content_calendars_workspace_id_idx on public.content_calendars (workspace_id);
create index campaign_items_calendar_id_idx on public.campaign_items (calendar_id);
create index campaign_items_workspace_scheduled_idx on public.campaign_items (workspace_id, scheduled_for);
create index exports_workspace_id_idx on public.exports (workspace_id);
create index exports_project_id_idx on public.exports (project_id);

-- Updated-at triggers.
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger set_workspaces_updated_at
before update on public.workspaces
for each row execute function public.set_updated_at();

create trigger set_workspace_members_updated_at
before update on public.workspace_members
for each row execute function public.set_updated_at();

create trigger set_brand_kits_updated_at
before update on public.brand_kits
for each row execute function public.set_updated_at();

create trigger set_projects_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create trigger set_generated_assets_updated_at
before update on public.generated_assets
for each row execute function public.set_updated_at();

create trigger set_content_calendars_updated_at
before update on public.content_calendars
for each row execute function public.set_updated_at();

create trigger set_campaign_items_updated_at
before update on public.campaign_items
for each row execute function public.set_updated_at();

create trigger set_exports_updated_at
before update on public.exports
for each row execute function public.set_updated_at();

-- RLS helper functions.
create or replace function public.is_workspace_member(target_workspace_id uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.invite_status = 'active'
  );
$$;

create or replace function public.has_workspace_role(
  target_workspace_id uuid,
  allowed_roles public.workspace_role[]
)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.workspace_members wm
    where wm.workspace_id = target_workspace_id
      and wm.user_id = auth.uid()
      and wm.invite_status = 'active'
      and wm.role = any(allowed_roles)
  );
$$;

-- Enable RLS.
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.brand_kits enable row level security;
alter table public.projects enable row level security;
alter table public.generated_assets enable row level security;
alter table public.content_calendars enable row level security;
alter table public.campaign_items enable row level security;
alter table public.exports enable row level security;

-- Draft policies. Review before production.
create policy "profiles_select_self"
on public.profiles for select
using (id = auth.uid());

create policy "profiles_update_self"
on public.profiles for update
using (id = auth.uid())
with check (id = auth.uid());

create policy "workspaces_select_members"
on public.workspaces for select
using (public.is_workspace_member(id));

create policy "workspaces_insert_owner"
on public.workspaces for insert
with check (owner_id = auth.uid());

create policy "workspaces_update_admins"
on public.workspaces for update
using (public.has_workspace_role(id, array['owner', 'admin']::public.workspace_role[]))
with check (public.has_workspace_role(id, array['owner', 'admin']::public.workspace_role[]));

create policy "workspace_members_select_members"
on public.workspace_members for select
using (public.is_workspace_member(workspace_id));

create policy "workspace_members_manage_admins"
on public.workspace_members for all
using (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin']::public.workspace_role[]));

create policy "brand_kits_select_members"
on public.brand_kits for select
using (public.is_workspace_member(workspace_id));

create policy "brand_kits_write_editors"
on public.brand_kits for all
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]));

create policy "projects_select_members"
on public.projects for select
using (public.is_workspace_member(workspace_id));

create policy "projects_write_editors"
on public.projects for all
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]));

create policy "generated_assets_select_members"
on public.generated_assets for select
using (public.is_workspace_member(workspace_id));

create policy "generated_assets_write_editors"
on public.generated_assets for all
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]));

create policy "content_calendars_select_members"
on public.content_calendars for select
using (public.is_workspace_member(workspace_id));

create policy "content_calendars_write_editors"
on public.content_calendars for all
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]));

create policy "campaign_items_select_members"
on public.campaign_items for select
using (public.is_workspace_member(workspace_id));

create policy "campaign_items_write_editors"
on public.campaign_items for all
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]));

create policy "exports_select_members"
on public.exports for select
using (public.is_workspace_member(workspace_id));

create policy "exports_write_editors"
on public.exports for all
using (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]))
with check (public.has_workspace_role(workspace_id, array['owner', 'admin', 'editor']::public.workspace_role[]));
```

## Future RLS Policy Notes

- Add project-level sharing only after a `project_permissions` or `client_portal_shares` table exists.
- Consider separate `select`, `insert`, `update`, and `delete` policies instead of broad `for all` policies before launch.
- Restrict hard deletes to owners/admins; editors should usually soft-delete.
- Add audit logging for membership changes, billing changes, and destructive actions.
- Use service-role operations only inside trusted server route handlers or background jobs.
- Avoid policies that query the same table recursively without a security-definer helper.
- Add Storage RLS policies that mirror workspace membership via storage path conventions and metadata records.

## API and Server Route Plan

Initial server-only routes should eventually include:

- `POST /api/auth/profile-bootstrap`
  - Creates profile, default workspace, and owner membership after Supabase Auth sign-up.
- `POST /api/assets/upload`
  - Validates files, uploads to Storage, creates `generated_assets` record.
- `POST /api/generate`
  - Checks auth, workspace access, usage limits, and credits before calling OpenAI.
- `POST /api/export`
  - Generates export, stores file, creates `exports` record, updates usage.
- `POST /api/billing/webhook`
  - Handles subscription and credit changes idempotently.

## Migration Path From localStorage

Do not replace the current implementation yet.

Recommended staged migration:

1. Add Supabase client/server utilities.
2. Add a data access layer with the same public methods as `lib/auth.ts`, `lib/projects.ts`, `lib/brandKit.ts`, and `lib/workspaces.ts`.
3. Gate Supabase persistence behind an environment flag.
4. Add profile bootstrap after real sign-up.
5. Migrate workspaces first.
6. Migrate brand kits and projects.
7. Migrate generated assets and exports.
8. Migrate content calendars and campaign items.
9. Add billing enforcement once usage events and credit ledger exist.

## Open Questions Before Implementation

- Should billing be user-level, workspace-level, or both?
- Should clients have access to full workspace data or only approved campaign/project shares?
- How long should generated assets be retained on free plans?
- Should export files be stored permanently or regenerated on demand?
- Should AI prompts be retained for history, support, and regeneration, or minimized for privacy?

## References

- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- Supabase Storage Access Control: https://supabase.com/docs/guides/storage/security/access-control
