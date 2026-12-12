# Brief: let people set text size per colour pair

Status: done

Tier: 1

## Request

From Tim, 2026-12-12: add an option to say a colour pair is large text or small text, so people can correct the size the tool guessed. Show a note beside it that the size comes from OCR on the image and may be wrong, and that if the person knows the real font size, they should set it here (state the size threshold: 24 px or bigger counts as large). The report must show the choice.

Design asked for:

- A per-colour-pair control in the results view, keyboard operable, with a visible label and the note linked by `aria-describedby`. Choices: "Use detected size" (default), "Large text", "Small text". Say what was detected next to it.
- A manual choice changes the thresholds used for that pair (3:1 AA and 4.5:1 AAA for large; 4.5:1 and 7:1 for small) and nothing else. Colour readings and ink measurement are unchanged.
- Large and small text stay in separate pairs as today. A manual choice applies to the whole pair, which may hold several text items; the note must say so.
- Every export (on-screen report, PDF, Markdown, and any other format in `src/export/`) shows, for each pair whose size was set by hand: "Text size set by you: large (detected: small)". Pairs left on detected size say "detected from the image". Wording lives in `src/export/strings.js`.
- A manual "large" that passes where detected small failed must be labelled in the report as depending on the user's size claim. No silent change.
- Choices live in memory for the session only. No storage, no upload.

## Out of scope

- The OCR engine and the detected-size rule in `src/core/contrast.js` (the detected value is still computed as today).
- Changing size per text item inside a pair.
- Remembering choices between sessions.
- Entering a numeric font size (a later option; this brief uses large or small only, with the threshold stated).

## Risk and rollback

The risk is a wrong pass: a person choosing "large" for small text. That is their explicit claim and the report records it, but it must never be hidden. A second risk is the report and the screen disagreeing, so exports must read the choice from the same data as the screen (`AnalysedEntry`; check `src/core/schema.js` before adding fields). Rollback is reverting the pull request.

## Definition of done

- Control per pair, works by keyboard and screen reader (axe and Pa11y clean, 44 px targets, four themes, no hard-coded colours).
- Changing the choice re-evaluates that pair's WCAG verdicts at once, with an `aria-live` announcement of the new result.
- All export formats show the choice and the detected size; the manual-pass label appears when it flips a fail to a pass.
- Default behaviour with no choice is byte-for-byte unchanged (existing tests pass untouched).
- New tests: threshold change both ways, export wording for each state, default unchanged.
- Version bumped in `package.json` and `package-lock.json`; architecture guide updated; pull request opened, not merged.
