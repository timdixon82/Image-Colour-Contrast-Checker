# Brief: 034-iccc-release-follow-ups

## Summary

Clear the follow-ups raised by Carol, Jacob and Jed while checking release 0.20.0.

- Status: `active`
- Branch: `fix/release-follow-ups`
- Mockup mode: D (no interface change intended)
- Priority: `1`
- Blockers: `None`

Tier: 1. Builder: Sean. Combined reviewer: Jed (security items and no behaviour change).

## Requirements

Findings in `.claude/work/033-iccc-design-system-adoption/`: `jacob-conformance-0.20.0.md`, `jed-security-0.20.0.md`, `carol-release-checklist-0.20.0.md`.

1. Fix the two high code scanning alerts in `src/theme-script.test.js`.
2. `src/core/image.js`: move browser API use out of core, or record an exception in the architecture guide, whichever is smaller and safe.
3. Add `scaleSource` and `pairOrder` to the `AnalysedEntry` typedef.
4. Move stray user-facing copy into `src/export/strings.js`.
5. Move canvas copying and footer building out of `src/main.js`.
6. Update the architecture guide for `report-view.js` imports and `ui/busy-button.js`.
7. Escape Markdown link and picture syntax from file names and image text in `src/export/markdown.js`, with tests.
8. Try removing `unsafe-inline` and `unsafe-eval` from the Content Security Policy. Keep whichever is needed, and say why. Check the production build reads text, makes both reports and saves the theme.
9. Check whether the node polyfills need the crypto modules (6 low advisories); remove if unused.
10. Update or remove the stale `VERSION` file (check `release-please-config.json`, which lists it) and correct `docs/release-process.md`.

## Outcomes

- Items 1 to 7 and 10: done.
- Item 8: partly. `unsafe-inline` is gone from the script rules. `unsafe-eval` stays: without it text reading fails, because `opencv.js` builds functions from strings. `style-src` was not changed.
- Item 9: checked, nothing removed. The build config already leaves the crypto modules out, and the built files hold no `elliptic` code. The 6 low advisories come from packages that `vite-plugin-node-polyfills` always installs; clearing them means replacing that plugin.
- CodeQL does not run on pull requests, so the two alerts close only after the merge.
- Production build checked locally in Playwright Chromium, WebKit and Firefox: text read, both reports downloaded, theme saved.

## Routing plan

Sean builds. Jed reviews. Sonja opens the pull request and holds the merge gate.

## Out of scope

- Anything in the team repository, including the `html-validate` version and the `theme.js` localStorage guard, which belongs to the design system (Tim: ignore the team master).
- New features or visible design changes.
- Workflow file changes.
- Dismissing code scanning alerts by hand.

## Risk and rollback

Risk: a tighter Content Security Policy or a code move breaks text reading or report export in the live build.

Rollback: revert the merge commit and redeploy.

## Definition of done

- [ ] Each item is done, or recorded here with the reason it was not.
- [ ] Tests, lint and build pass; production build reads text and exports both reports with no new console errors.
- [ ] Both code scanning alerts no longer appear on the pull request.
- [ ] Version bumped above 0.20.0 (package.json and lock file) for behaviour changes.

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
