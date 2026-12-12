# Answers

Answered by Tim, 2026-12-12.

## Q-ICCC4: switched-off checks in the report

B: leave switched-off checks out. Added by Tim: the report must say clearly what was checked, for example "This report checks the image for WCAG AA only."

## Q-ICCC5: report sections that can be switched off

B: none. Only the checks can be switched off.

## Q-ICCC6: remembering choices

B: remember choices on this device.

## Consequences for the design

- No "Not run" rows. Because rows are left out, the scope statement is the only protection against a partial report being read as a full one. It must appear on screen, at the top of the PDF and in the Markdown header, in plain words, listing exactly what was checked.
- The report-sections group and "which results to show" group come out of the mockup.
- Remembered choices need a visible note that they are remembered, and a reset. Storage holds only the choices, never image data. Check this against the privacy statement.
