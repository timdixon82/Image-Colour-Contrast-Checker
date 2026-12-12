# Brief: mockup of advanced options for what to scan and report

Status: active

Tier: 0 (mockup only, no product code)

Mockup mode: A (static HTML prototype)

## Request

From Tim, 2026-12-12: a mockup of giving people options for what to scan for and include in the analysis and the report. It is an advanced option. The default is to show everything.

## Design asked for

- An "Advanced options" disclosure, collapsed by default, keyboard operable, reachable before results are produced. With it closed or untouched, behaviour is exactly today's: everything analysed and shown.
- Choices cover the analysis checks that exist today (read `src/export/checks.js` `pairChecks()` and `src/core/analyse.js` to list them: WCAG AA, AAA, APCA, vestibular, cognitive, colour vision) and what the report includes (on-screen, PDF, Markdown sections). Also consider: text size handling, which text to include. Propose, do not invent features the code cannot support; mark any that need new engine work.
- A visible, plain-text summary of the current selection ("All checks on" or "3 of 6 checks on"), a "Select all" reset, and a clear statement in the report when anything was switched off, so no one mistakes a partial report for a full one.
- Show how a partial report reads: the on-screen report, and the Markdown header line.
- WCAG 2.2 AAA, four themes using tokens from `src/styles.css`, 44 px targets, one H1, no hard-coded hex values, native controls (checkbox group in a fieldset) preferred.

## Out of scope

- Any change to product code, tests or the live site.
- Building the feature.

## Risk and rollback

Mockup only, in this work folder. Nothing is deployed. Main risk: a partial report being mistaken for a full pass; the mockup must show how that is prevented.

## Definition of done

- One static `mockup/index.html` (with inline or adjacent CSS) in this work folder, openable from the file system.
- A short `design-notes.md`: the control list, defaults, wording, what needs engine work, and open questions for Tim, numbered with `bash scripts/next-q.sh`.
- Checked with axe in at least two themes.
