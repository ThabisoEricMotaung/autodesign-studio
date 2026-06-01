# AutoDesign Studio Known Issues

Use this file during tester preparation. Update it when an issue is fixed, intentionally deferred, or newly discovered.

## Current Known Issues

### Lint Baseline Blocks `npm run check`

`npm run lint` currently reports pre-existing repo-wide ESLint errors and warnings. Examples include React hook purity rules, synchronous state updates inside effects, unused variables, explicit `any` types, and helper build files that ESLint attempts to parse.

The new `npm run check` command intentionally runs lint first so this debt remains visible. A tester release should either resolve the lint baseline or explicitly record an approved exception with the exact lint output reviewed.

### Demo Authentication Only

Authentication is still a local browser prototype. It is suitable for local testing, not production accounts or multi-device sessions.

### Studio Sound Preview Availability

Some Studio Sound moods may report that preview audio is coming soon when an audio asset is unavailable.

### Intro Video Placeholder

The dashboard walkthrough intro video is not configured yet and displays a coming-soon message.

## Fixed Issues

### Floating Settings Duplication

The duplicate bottom-left floating Settings control was removed. Existing sidebar settings access remains available.

### Studio Sound Placement

Studio Sound now appears in the authenticated dashboard header instead of the public root layout. It no longer appears on landing, sign-in, or public share pages.

### Direct Saved-Data Storage Calls

Saved projects, workspaces, brand kits, Brand DNA, campaign calendars, usage credits, profile state, walkthrough state, theme preferences, and Studio Sound preferences now use the local storage adapter. Existing keys and payload shapes remain compatible.

## Deferred Issues

### Hosted Backend

Backend selection and integration are intentionally deferred. The active storage system remains localStorage through `lib/storage/localStorageAdapter.ts`.

### Real Authentication

Provider-backed authentication, password handling, and server-enforced ownership checks are deferred until backend selection.

### Billing And Remote Credit Enforcement

Payments, billing webhooks, and server-transactional credit consumption are deferred.

### Asset Object Storage

Generated images, uploads, logos, and exports still need a future object-storage design before production use.

### Automated Browser Tests

The current gate provides lint, typecheck, build, and a documented manual smoke process. End-to-end browser automation is a later improvement.

## Tester Notes

- Use desktop Chrome and a `390px` mobile viewport for every release pass.
- Refresh after saving data to catch persistence regressions.
- Exercise light, dark, and automatic themes.
- Test generation failure handling as well as successful generation.
- Record the commit tested and any accepted issues before sharing a build.

