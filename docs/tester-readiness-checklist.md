# AutoDesign Studio Tester Readiness Checklist

Run this checklist before each tester release and after major UI, storage, or generation changes.

## Automated Gate

Run:

```bash
npm run check
```

The gate runs lint, TypeScript validation, and the production build. Do not send a release to testers while this command reports errors. Review `docs/known-issues.md` for the current baseline and deferred work.

Run the automated browser smoke suite:

```bash
npm run smoke:rc
```

The suite exercises the dashboard at `390px`, Studio Sound placement, walkthrough readability, Design Studio, sharing, campaign expansion, theme persistence, saved-project persistence, and generation validation errors.

## Smoke Test Routine

After every major change:

- Test in desktop Chrome.
- Test at a mobile viewport width of `390px`.
- Refresh the page and confirm saved state persists.
- Switch between light, dark, and automatic themes.
- Trigger or simulate generation error handling and confirm the app remains usable.

## Desktop Layout

- Open the landing page, sign-in page, dashboard, studio, templates, and content calendar.
- Confirm headers, sidebars, cards, modals, and floating controls do not overlap.
- Confirm Studio Sound appears in the authenticated dashboard header only.
- Confirm Help, UpScroll, and theme controls remain accessible.

## Mobile Layout

- Set Chrome responsive mode to `390px` width.
- Confirm the sidebar opens as a drawer and does not cover required actions permanently.
- Confirm header actions remain tappable and Studio Sound is icon-only.
- Confirm forms, cards, dropdowns, modals, exports, and calendar views do not overflow the viewport.

## Login And Signup

- Create a demo account through signup and confirm dashboard navigation.
- Sign out and confirm the landing page is visible.
- Sign in again and confirm the saved profile is restored.
- Refresh after sign-in and confirm the session remains available locally.

## Dashboard

- Confirm the default workspace loads.
- Switch dashboard tabs and use browser back navigation.
- Refresh and confirm the active workspace and workspace mode persist.
- Create or edit a workspace and confirm it survives refresh.

## Design Generation

- Generate a standard design and confirm the editor opens with generated content.
- Confirm loading states are visible while generation is running.
- Test an API error or unavailable generation route and confirm a readable error is shown.
- Confirm the page remains usable after an error.

## Saved Projects

- Save a project, refresh, and reopen it.
- Rename, duplicate, and delete a saved project.
- Confirm workspace-scoped projects do not disappear after switching tabs or refreshing.

## Brand Kits

- Create or update a brand kit.
- Activate a kit, refresh, and confirm it remains active.
- Confirm logo, color, typography, tone, and visual-style fields restore correctly.

## Campaign Set

- Generate a base design and open the campaign-set section.
- Confirm matching formats render.
- Export at least one campaign format.
- Open the campaign share flow and confirm the shared design metadata loads.

## Content Calendar

- Generate a calendar and switch between weekly, monthly, and flow views.
- Select an item and generate a design from it.
- Refresh and confirm the calendar, selected view, and saved state restore.
- Reset the calendar and confirm the saved calendar is removed.

## Sharing

- Share a saved project and a campaign format.
- Open the generated share URL in a separate tab.
- Confirm private/public visibility behavior matches the current prototype.
- Confirm the public share page does not show authenticated-only Studio Sound.

## Studio Sound

- Confirm Studio Sound does not appear on landing, sign-in, signup, or public share pages.
- Confirm it appears in the logged-in dashboard header.
- Choose a mood, adjust volume, mute, disable, and re-enable sound.
- Refresh and confirm preferences restore without autoplay surprises.

## Walkthrough And Tour

- Start, advance, exit, and finish the walkthrough.
- Confirm skipped or completed status persists after refresh.
- Confirm the tour does not block normal dashboard use after dismissal.

## Theme Switching

- Switch between automatic, light, and dark themes.
- Refresh on each mode and confirm the chosen mode restores without a visible flash.
- Check landing, sign-in, dashboard, editor, calendar, and share pages in both light and dark themes.

## Exports

- Export PNG and PDF from the editor.
- Confirm downloaded files open correctly.
- Export a campaign package where available.
- Confirm exports do not leave the UI stuck in a loading state.

## Credits And Usage

- Generate content and confirm the credit balance changes by the expected amount.
- Refresh and confirm credits and usage history persist.
- Confirm zero-credit or insufficient-credit messaging is understandable.

## localStorage Persistence

- Refresh after saving profile, workspace, project, brand kit, calendar, theme, Studio Sound, and walkthrough state.
- Confirm existing browser data still loads after storage-adapter changes.
- Place malformed JSON in a test storage key and confirm the app falls back safely rather than crashing.
- Confirm `autodesign-storage-version` is present after using adapter-backed features.

## Release Sign-Off

Record:

- Tester release date and commit.
- Browser and viewport tested.
- `npm run check` result.
- Any accepted issues linked from `docs/known-issues.md`.
