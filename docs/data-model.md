# AutoDesign Studio Data Model

## Purpose

This is the provider-neutral data model for a future backend. The app currently stores JSON in the browser through `localStorageAdapter`; no hosted database is active.

## Ownership Model

- A user owns or joins one or more workspaces.
- Projects, brand kits, campaigns, and assets belong to a workspace.
- Every remote read and write must validate the authenticated user's workspace membership.
- Email is display and contact metadata. Future records should use immutable provider-issued user IDs.

## Core Entities

### User Profile

| Field | Notes |
| --- | --- |
| `id` | Immutable auth-provider user ID |
| `email` | Display and support metadata |
| `displayName` | Optional profile name |
| `createdAt`, `updatedAt` | Audit timestamps |

### Workspace

| Field | Notes |
| --- | --- |
| `id` | Stable workspace ID |
| `ownerId` | User profile ID |
| `name`, `description`, `industry` | Workspace metadata |
| `logoAssetId` | Optional object-storage reference |
| `color`, `emoji` | UI presentation |
| `settings` | Client view, approval, and brand-lock rules |
| `createdAt`, `updatedAt` | Audit timestamps |

### Workspace Member

| Field | Notes |
| --- | --- |
| `workspaceId`, `userId` | Unique membership pair |
| `role` | `owner`, `admin`, `editor`, `viewer`, or `client` |
| `inviteStatus` | `active`, `pending`, or `declined` |
| `addedAt` | Audit timestamp |

### Brand Kit

| Field | Notes |
| --- | --- |
| `id`, `workspaceId`, `createdBy` | Identity and ownership |
| `businessName`, `tagline`, `industry` | Brand metadata |
| `primaryColor`, `secondaryColor`, `accentColor` | Brand palette |
| `fontStyle`, `tone`, `visualStyle` | Creative settings |
| `logoAssetId` | Optional object-storage reference |
| `createdAt`, `updatedAt` | Audit timestamps |

### Project

| Field | Notes |
| --- | --- |
| `id`, `workspaceId`, `createdBy` | Identity and ownership |
| `name`, `source` | Display metadata |
| `snapshot` | Versioned editor-state JSON |
| `generatorContext` | Prompt and generator inputs |
| `createdAt`, `updatedAt` | Audit timestamps |

### Campaign

| Field | Notes |
| --- | --- |
| `id`, `workspaceId`, `createdBy` | Identity and ownership |
| `campaignName`, `theme`, `industry`, `goal` | Strategy metadata |
| `startDate`, `endDate`, `duration` | Schedule |
| `phase`, `view`, `selectedItemId` | UI state where useful |
| `createdAt`, `updatedAt` | Audit timestamps |

### Campaign Item

| Field | Notes |
| --- | --- |
| `id`, `campaignId`, `workspaceId` | Identity and ownership |
| `date`, `dayOfWeek`, `phase` | Schedule |
| `platform`, `contentType`, `format` | Channel metadata |
| `headline`, `caption`, `hashtags`, `cta` | Content |
| `visualTheme`, `imagePrompt`, `promotionalAngle` | Creative direction |
| `status` | `planned`, `generating`, or `ready` |

### Credit Account

| Field | Notes |
| --- | --- |
| `userId` or `workspaceId` | Choose billing scope before implementation |
| `plan` | `free`, `creator`, `business`, or `agency` |
| `creditsRemaining`, `creditsUsedThisMonth` | Current balance |
| `totalEventsThisMonth`, `monthlyResetDate` | Period tracking |
| `updatedAt` | Audit timestamp |

### Usage Event

| Field | Notes |
| --- | --- |
| `id`, `userId`, `workspaceId` | Identity and ownership |
| `type` | `design`, `image`, `campaign`, `export`, `template`, or `motion` |
| `credits`, `description`, `timestamp` | Usage ledger entry |

### Asset

| Field | Notes |
| --- | --- |
| `id`, `workspaceId`, `projectId`, `createdBy` | Identity and ownership |
| `type` | Logo, upload, generated image, export, thumbnail, or support image |
| `storagePath`, `mimeType`, `fileSizeBytes` | Object-storage metadata |
| `width`, `height`, `sourcePrompt` | Optional metadata |
| `createdAt`, `deletedAt` | Lifecycle timestamps |

## Current Browser Payloads

The local adapter intentionally stores the existing payloads unchanged:

- Projects are arrays of saved editor snapshots.
- Brand kits are arrays plus a separate active-kit ID.
- Workspaces are arrays plus a separate active-workspace ID.
- Credits store one balance object and a bounded usage-event array.
- Campaign calendar storage contains the generated calendar and current UI selection state.

## Future Constraints

- Use stable IDs and timestamps for every mutable entity.
- Version JSON snapshots before server migration.
- Store binary image data in object storage, not relational tables.
- Make credit updates transactional and server-controlled.
- Add soft deletion for recovery and hard deletion for privacy requests.
- Keep provider SDKs behind repositories so product code is not tied to one backend.

