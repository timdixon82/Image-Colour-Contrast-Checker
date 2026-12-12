# Brief: choose which checks to run (advanced option)

Status: done

Tier: 1

## Request

From Tim, 2026-12-12: build the advanced option to choose what the tool checks for. Default is everything on. Mockup skipped by Tim. The mockup in `.claude/work/028-iccc-advanced-analysis-options-mockup/` and its `design-notes.md` and `answers.md` are reference only; where this brief differs, this brief wins.

## Design

- An "Advanced options" disclosure (native details), closed by default, placed before analysis. Inside, a fieldset "Checks to run" with one checkbox for each of the six checks built by `pairChecks()` in `src/export/checks.js` (WCAG AA, WCAG AAA, APCA, vestibular, cognitive, colour vision). All on by default.
- A live plain-text summary ("All 6 checks on", "2 of 6 checks on") in a polite live region. A "Select all" button that restores the default.
- At least one check must stay on: if none is on, say so and block Analyse with a clear message.
- Switched-off checks are left out of the analysis and the report. No "Not run" rows.
- Scope statement (Tim's rule): every report says exactly what was checked, in plain words, for example "This report checks the image for WCAG AA only." Generate grammatically for 1, 2, 3 or more checks ("A, B and C"), and "all six checks" when all are on. It appears at the top of the on-screen report, at the top of the PDF, and in the Markdown header (and in any other export under `src/export/`). When fewer than six are on, also show a visible partial-report line: "Partial report: N of 6 checks were run. This is not a full accessibility check."
- Overall verdicts and totals must only count checks that were run, and the wording must not imply a full pass when checks were skipped (for example "Passes the checks that were run: WCAG AA", never a bare "Pass").
- Choices are remembered on this device (localStorage, one small key holding only the check selection). A visible line in the section says: "Your choices are remembered on this device. Only these choices are stored, never your images." "Select all" resets and clears the stored value. Handle storage being blocked or corrupt by falling back to all on. Check the privacy statement and any privacy copy in the repo and update it truthfully. The service worker and CSP must not need changes; confirm.
- Scope: this is about which of the six checks run and show. The manual text size control stays as is.

## Out of scope

- OCR, ink colour measurement, size detection.
- Switching off report sections, filters such as "fails only", numeric text sizes.
- Any server, upload or account.

## Risk and rollback

Risk: a partial report read as a full pass. Defences: scope statement and partial line in every export, verdict wording, default all on, at-least-one rule. Second risk: remembered choices surprising a later visitor; defence: the visible line and the reset. Rollback: revert the pull request; stored key is then ignored.

## Definition of done

- Default behaviour with nothing changed is identical to today (existing tests pass untouched).
- Every export carries the scope statement; partial reports carry the partial line; totals and verdict wording honest.
- Keyboard and screen-reader operable, 44 px targets, four themes using tokens, axe clean, strings only in `src/export/strings.js` or the UI strings home, checks only via `pairChecks()`.
- Tests: scope sentence for 1 to 6 checks, at-least-one rule, storage blocked or corrupt, export wording, default unchanged.
- Version bumped in `package.json` and `package-lock.json`; architecture guide updated; pull request opened, not merged.
