# Brief: UX review of the checker page and report

Status: active

Tier: 0 (review and proposal only, no product code)

## Request

From Tim, 2026-12-12: have the page reviewed by a UX expert to see if it can be improved. Tim's notes, verbatim in meaning:

1. At the image summary, show WCAG AA, WCAG AAA and Advanced Checks as separate pass or fail results.
2. External checks: add WebAIM Contrast Checker and VADChecker links. Keep them short and brief. (Verify the exact names and addresses before using them.)
3. The new text size selector takes up too much space. Condense it and make it simple.
4. Would it make sense to show the image and its text in the section that is not expanded?
5. Would it make sense to put the hex values below the colour swatch, freeing column space so WCAG AA and AAA each get their own column?
6. Should text size be chosen in the main results row, not in the expanded section? It should say "under 24 px" for small and "24 px or more" for large, so people know. (Tim asks whether points are better; check WCAG's wording: 18 point or 14 point bold, which is 24 px or 18.66 px bold.)
7. Screenshot scaling is confusing and needs to be simplified.
8. Would it make sense to make this a multi-step process: upload images, then choose screenshot size (Tim prefers "pixel density") and the checks to run, then show results?
9. The report (PDF, and any other export) needs the logo in the header, and it should match the test (results) screen.

Tim has a further image for extra testing and will supply it later.

## What to produce

A written review in `ux-review.md` in this work folder: for each of the nine notes, a clear answer (yes, no or yes with changes), the reasoning for someone who uses a screen reader, and a concrete proposal. Then one combined proposed flow and results layout described in full text (heading structure, reading order, what is in each step, what is in the collapsed row and what in the expanded detail). Also list any further problems you find, by priority. Use the real code and the existing screenshots (`.claude/work/027-*/screenshots`, `.claude/work/029-*/screenshots`) as evidence; do not guess what the page looks like.

Constraints to respect: no wrong passes ever (Tim's core rule); WCAG 2.2 AAA; four themes with tokens only; 44 px targets; all copy in `src/export/strings.js`; one source of truth for verdicts (`pairChecks()`); the manual text-size override and choose-checks features just shipped (versions 0.11.2 and 0.12.4) must keep their honesty wording (scope sentence, named checks, "Manual override (detected: X)").

## Out of scope

Any product code change, tests or deployment. Building is a separate decision for Tim.

## Risk and rollback

None: documents only. Risk in the proposals themselves: moving the size choice into the collapsed row, or a multi-step flow, must not hide the OCR-may-be-wrong note or the scope sentence.

## Definition of done

`ux-review.md` answers all nine notes, gives one combined proposal with a screen-reader reading order, lists priorities and effort per item (small, medium, large), and ends with numbered questions for Tim (`bash scripts/next-q.sh` for numbering; Simon has no shell, so Sonja will confirm numbers), lettered options, recommendation named.
