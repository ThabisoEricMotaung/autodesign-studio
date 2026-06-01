# AutoDesign Studio Backend Roadmap

## Current Decision

AutoDesign Studio remains a local-first application. Do not add Supabase, Firebase, Neon, Convex, or any other hosted backend yet. No backend environment variables are required for local use.

The active implementation is `lib/storage/localStorageAdapter.ts`. It preserves the existing browser storage keys and JSON payloads so current users keep their saved data.

The adapter writes `autodesign-storage-version` and exposes an idempotent `migrateStoredData` placeholder for future schema changes. Corrupted JSON is removed and callers receive domain-specific fallback values.

## Storage Boundary

The following product domains now persist through the storage adapter:

| Domain | Current key pattern |
| --- | --- |
| Saved projects | `ads_projects_{email}` and `ads_projects_{email}_ws_{workspaceId}` |
| Legacy saved projects | `autodesign-studio-projects` |
| Brand kits | `ads_brand_kits_{email}` and workspace-scoped variant |
| Active brand kit | `ads_active_brand_kit_{email}` and workspace-scoped variant |
| Workspaces | `ads_workspaces_{email}` |
| Active workspace | `ads_active_workspace_{email}` |
| Credit balance | `ads_credits_{email}` |
| Usage events | `ads_usage_{email}` |
| Campaign calendar | `autodesign-content-calendar:{email}` |

Preferences such as theme, Studio Sound, onboarding, and demo authentication remain local browser concerns. They do not need a remote persistence path yet.

The root layout contains one intentional pre-hydration theme bootstrap read. It runs before client modules can load so saved theme selection does not flash during startup. Normal theme reads and writes go through the adapter.

## Why The Adapter Is Synchronous Today

`localStorage` is synchronous and the existing UI reads it during client-side setup. Hosted databases are asynchronous. Swapping a remote SDK directly into the current synchronous adapter would hide loading, failure, retry, and conflict behavior.

Before a hosted backend is introduced, add async domain repositories above the adapter:

```ts
interface ProjectRepository {
  list(workspaceId: string): Promise<Project[]>;
  save(project: Project): Promise<Project>;
  remove(projectId: string): Promise<void>;
}
```

The current adapter is the compatibility layer for local development, not a claim that every future backend is a drop-in synchronous replacement.

## Migration Phases

### Phase 1: Local Adapter

- Keep `localStorageAdapter` active.
- Preserve existing keys and payload shapes.
- Add no hosted-backend dependencies.
- Require no new environment variables.

### Phase 2: Async Repositories

- Introduce repositories for projects, brand kits, workspaces, credits, usage events, and campaigns.
- Keep a local repository implementation backed by `localStorageAdapter`.
- Add explicit loading and error states where remote reads will later occur.
- Add schema validation and versioned migrations for persisted JSON.

### Phase 3: Authentication And Ownership

- Replace demo localStorage authentication with a real authentication provider.
- Use provider-issued immutable user IDs as ownership keys.
- Keep email as profile metadata, not as the database primary key.
- Add workspace membership checks for every read and write.

### Phase 4: Remote Backend Evaluation

Evaluate Firebase, Supabase, Neon/Postgres, Convex, or another backend against:

- Authentication fit.
- Per-workspace authorization support.
- Transaction support for credits.
- Query needs for projects and campaigns.
- Object storage for logos, generated images, and exports.
- Realtime collaboration requirements.
- Operational cost and local development experience.

### Phase 5: Controlled Migration

- Add a feature flag for remote storage.
- Import existing local records after user confirmation.
- Make imports idempotent with stable IDs.
- Record migration status per user and domain.
- Keep a temporary local export path until migration is verified.

## Backend Safety Requirements

- Keep `OPENAI_API_KEY` server-side only.
- Perform credit consumption atomically on the server once billing is real.
- Validate workspace membership on the server.
- Store files in private object storage and persist metadata references in the database.
- Add input validation, rate limiting, audit events, and deletion workflows.
- Never require Supabase variables until Supabase is intentionally selected and integrated.
