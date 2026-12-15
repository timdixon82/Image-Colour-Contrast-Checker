# Design system colour exceptions

Colours in this project that are not theme tokens, or that differ from the design system (ds-version 2026-12-14a). Recorded on 2026-12-15.

## Project-only token values

- `--accent-small`, small accent text and links. Light `#0C3B64` and Muted Light `#234A73` are the accent. Dark uses `#E3C196` (sand) in place of the orange accent, so that small text is not orange. Muted Dark uses `#E3C196`, its accent; text on the accent tint there uses `--fg`, because the accent is 6.01 to 1 on it.
- `--button-bg` and `--button-bg-hover` now equal `--accent` and `--accent-hover` in every theme.

## Fixed colours in graphics and files

These cannot use CSS variables, so they hold fixed values.

- Logo and favicon (`public/favicon.svg`, `src/export/logo.js`): brand navy `#0C3B64`, brand orange `#EB9C52` and white `#FFFFFF`.
- PDF report (`src/export/pdf.js`, `src/lib/pdf-ua/index.js`): Muted Light values. The page is white paper, not the Muted Light card colour. The group row uses `--bg`.
- Markdown report icons (`src/export/markdown.js`): the warning triangle is `#DDB84B` with a `#272727` edge and mark; the swatch edge is `#797D83`.

## Fixed colours that are not from the design system

- `rgb(220,38,38)` in `src/render/canvas.js`: the red box drawn on the user's own picture to mark the text that was read. It is part of the picture, not the page, and does not change with the theme.

## Links in the Dark theme

The design system colours links with `--accent`. In Dark that is orange, so this project colours links with `--accent-small`, and a hovered link with `--fg`.
