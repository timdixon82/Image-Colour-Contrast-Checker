# Brief: 033-iccc-design-system-adoption

## Summary

Adopt Tim Dixon Design System ds-version 2026-12-14a so this project matches the team colours and passes the current border contrast rules.

- Status: `active`
- Branch: `feat/design-system-2026-12-14a` (built on `fix/softer-orange`, pull request 129)
- Mockup mode: D (no mockup; token update only)
- Priority: `1`
- Blockers: `None`

Tier: 1. Builder: Sean. Combined reviewer: Carol.

## Requirements

`/Users/timdixon/Code/AgentTeam/docs/patterns/design-system-adoption.md`, Sean's Steps 1 to 6 and Carol's six checks. Step 7 (lint config) applies only if the project uses OxLint. Canonical files: `/Users/timdixon/Code/AgentTeam/docs/design-system/tokens/`.

This project keeps its tokens inline in `src/styles.css`. Merge the canonical values there rather than adding a second token file, and add the `ds-version: 2026-12-14a` comment.

Tim's decisions:

- Q-ICCC40: B. Use the master orange `#EB9C52`, replacing the softer tan.
- Q-ICCC41: A. Build on pull request 129, keeping its skip link hover fix and its calmer Muted Dark small accent. One new pull request; close 129.

Changes:

1. Update all four themes to canonical values, including the much stronger borders.
2. Keep project-only tokens (`--button-bg`, `--accent-small`, `--warn` and similar). Remove overrides that are no longer needed; rescore those kept.
3. Button text on navy is `var(--accent-text)` (light grey).
4. Move the inline theme bootstrap to a `theme.js` served unchanged, first script in `<head>` on `index.html` and `privacy.html`. Check it works in the production build, with the service worker and offline.
5. Update the PDF report colours (`src/export/pdf.js`) to Muted Light.
6. Replace, or record as exceptions in `docs/`, fixed colours in the logo, favicon, Markdown report icons and `src/lib/pdf-ua/`.
7. No orange or sky on small body text in Light or Dark.
8. Score every pair, edge and focus outline with the logic in `/Users/timdixon/Code/AgentTeam/scripts/check-theme-colours.js` (read only). Bump the version and update `CHANGELOG.md`.

## Routing plan

Sean builds. Carol reviews. Sonja opens the pull request and holds the merge gate.

## Out of scope

- Layout, copy or feature changes.
- Editing any file in the team repository.
- The template sync and dependency updates.

## Risk and rollback

Risk: a token change leaves a colour pair below its contrast floor, or the moved theme script causes a flash or breaks theme saving.

Rollback: revert the merge commit and redeploy.

## Definition of done

- [ ] All four themes match canonical values, with each difference recorded.
- [ ] Text 7 to 1 or better; edges and focus 3 to 1 or better; no HARSH, HIGH or FAIL; muted text pairs SAFE.
- [ ] Theme choice is applied before the page draws and is saved, on both pages.
- [ ] Old hex values are gone, apart from recorded exceptions.
- [ ] Tests, lint and build pass; axe and Pa11y pass in all four themes.
- [ ] Version bumped and `CHANGELOG.md` updated.

## Approved GitHub actions

- [x] Create a branch
- [x] Commit to a branch
- [x] Push a branch other than the main branch
- [x] Open a pull request
- [x] Comment on a pull request or an issue
- [x] Create an issue

## Not pre-approved

- Merging to the main branch. This always needs Tim's express approval at the time.
- Publishing to a blog or a social media account.

## Never allowed

The hard deny-list from `CLAUDE.md`.
