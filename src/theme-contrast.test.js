import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { hexToRgb, luminance, wcagContrast } from './core/contrast.js';

const css = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');
const THEMES = ['light', 'dark', 'muted-light', 'muted-dark'];

function tokens(theme, source = css) {
  const marker = `[data-theme="${theme}"]`;
  const start = source.indexOf(marker);
  if (start === -1) throw new Error(`Theme block not found: ${marker}`);
  const open = source.indexOf('{', start + marker.length);
  if (open === -1 || source.slice(start + marker.length, open).trim() !== '') {
    throw new Error(`Theme block has no opening brace: ${marker}`);
  }
  const close = source.indexOf('}', open);
  if (close === -1) throw new Error(`Theme block is not closed: ${marker}`);
  const body = source.slice(open + 1, close);
  const out = {};
  for (const [, k, v] of body.matchAll(/(--[\w-]+):\s*(#[0-9A-Fa-f]{6})\b/g)) out[k] = v;
  return out;
}

const ratio = (a, b) => {
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  return wcagContrast(luminance(r1, g1, b1), luminance(r2, g2, b2));
};

/** Alpha-composite `fg` at `a` over `bg`, returned as hex. */
function over(fg, a, bg) {
  const F = hexToRgb(fg);
  const B = hexToRgb(bg);
  return '#' + F.map((v, i) => Math.round(v * a + B[i] * (1 - a)).toString(16).padStart(2, '0')).join('');
}

const SUBTLE_ALPHA = { light: 0.08, dark: 0.16, 'muted-light': 0.08, 'muted-dark': 0.12 };

describe.each(THEMES)('%s theme: small accent text reaches AAA on its real surfaces', (theme) => {
  const t = tokens(theme);

  it('defines --accent-small', () => {
    expect(t['--accent-small']).toBeDefined();
  });

  it('small accent text (--accent-small) is at least 7:1 on every surface', () => {
    for (const s of ['--bg', '--bg-card', '--neutral-bg']) {
      expect(ratio(t['--accent-small'], t[s]), s).toBeGreaterThanOrEqual(7);
    }
  });

  it('text on the tinted card is at least 7:1', () => {
    const tint = over(t['--accent'], SUBTLE_ALPHA[theme], t['--bg-card']);
    // Muted Dark uses --fg on the tint (design system rule; see styles.css).
    const text = theme === 'muted-dark' ? '--fg' : '--accent-small';
    expect(ratio(t[text], tint)).toBeGreaterThanOrEqual(7);
  });
});

const hslSaturation = (hex) => {
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  if (mx === mn) return 0;
  const l = (mx + mn) / 2;
  const d = mx - mn;
  return (l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)) * 100;
};

describe.each(THEMES)('%s theme: text tokens stay AAA on every surface', (theme) => {
  const t = tokens(theme);
  const surfaces = ['--bg', '--bg-card', '--neutral-bg'];
  const texts = ['--fg', '--fg-muted', '--neutral', '--pass', '--fail', '--warn'];

  it.each(texts)('%s is at least 7:1 on every surface', (tok) => {
    for (const s of surfaces) {
      expect(ratio(t[tok], t[s]), `${tok} on ${s}`).toBeGreaterThanOrEqual(7);
    }
  });

  // --accent is brand orange or sand in the dark themes (large elements and
  // links on the page and card); small text on --neutral-bg uses --accent-small.
  it('--accent is at least 7:1 on --bg and --bg-card', () => {
    for (const s of ['--bg', '--bg-card']) {
      expect(ratio(t['--accent'], t[s]), `--accent on ${s}`).toBeGreaterThanOrEqual(7);
    }
  });

  it('status text is at least 7:1 on its own pill background', () => {
    for (const k of ['pass', 'fail', 'warn']) {
      expect(ratio(t[`--${k}`], t[`--${k}-bg`]), k).toBeGreaterThanOrEqual(7);
    }
  });
});

// --accent is brand orange in Dark, which is for large elements only. So no rule
// that paints --neutral-bg may set its own text to --accent; it must use
// --accent-small.
describe('small text on --neutral-bg never uses --accent', () => {
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => ({ sel: sel.trim(), body }));
  const offenders = rules
    .filter(({ body }) => /(^|[\s;])background(-color)?:\s*var\(--neutral-bg\)/.test(body))
    .filter(({ body }) => /(^|[\s;])color:\s*var\(--accent\)/.test(body))
    .map(({ sel }) => sel);

  it('no rule combines background --neutral-bg with color --accent', () => {
    expect(offenders).toEqual([]);
  });

  it('the checker links on the detail panel use --accent-small', () => {
    expect(css).toMatch(/\.checker-links a\s*\{[^}]*color:\s*var\(--accent-small\)/);
  });
});

describe('dropzone keeps the global focus ring (WCAG 2.4.13)', () => {
  it('.dropzone:focus-visible draws a 3px --accent outline with 3px offset', () => {
    const m = css.match(/\.dropzone:focus-visible\s*\{([^}]*)\}/);
    expect(m, 'rule exists').not.toBeNull();
    expect(m[1]).toMatch(/outline:\s*3px solid var\(--accent\)/);
    expect(m[1]).toMatch(/outline-offset:\s*3px/);
  });

  it.each(THEMES)('%s: the ring is at least 3:1 on the page and the card', (theme) => {
    const t = tokens(theme);
    for (const s of ['--bg', '--bg-card']) {
      expect(ratio(t['--accent'], t[s]), s).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('one button height (--button-height)', () => {
  it('is 44 pixels', () => {
    expect(css).toMatch(/--button-height: 2\.75rem;/);
  });

  it.each(['.button', '.glossary-item > summary'])('%s uses it', (selector) => {
    const rule = css.slice(css.indexOf(`\n${selector} {`));
    expect(rule.slice(0, rule.indexOf('}'))).toMatch(/min-height:\s*var\(--button-height\)/);
  });
});

describe.each(THEMES)('%s theme: filled controls (primary button, skip link) are AAA', (theme) => {
  const t = tokens(theme);

  it('text on the button fill is at least 7:1 at rest and on hover', () => {
    expect(ratio(t['--accent-text'], t['--button-bg']), 'rest').toBeGreaterThanOrEqual(7);
    expect(ratio(t['--accent-text'], t['--button-bg-hover']), 'hover').toBeGreaterThanOrEqual(7);
  });

  it('the button fill is distinct from the page and card (non-text 3:1)', () => {
    for (const s of ['--bg', '--bg-card']) {
      expect(ratio(t['--button-bg'], t[s]), s).toBeGreaterThanOrEqual(3);
    }
  });
});

describe.each(THEMES)('%s theme: borders and design system values', (theme) => {
  const t = tokens(theme);

  it('--border is at least 3:1 on every surface', () => {
    for (const s of ['--bg', '--bg-card', '--neutral-bg']) {
      expect(ratio(t['--border'], t[s]), s).toBeGreaterThanOrEqual(3);
    }
  });

  it('filled controls take the accent colours', () => {
    expect(t['--button-bg']).toBe(t['--accent']);
    expect(t['--button-bg-hover']).toBe(t['--accent-hover']);
  });
});

describe('orange and sky stay off small text', () => {
  it('links, link buttons and footer hover use --accent-small', () => {
    expect(css).toMatch(/\na\s+\{ color: var\(--accent-small\); \}/);
    expect(css).toMatch(/\.link-button\s*\{[^}]*color:\s*var\(--accent-small\)/);
    expect(css).toMatch(/\.app-footer a:hover\s*\{ color: var\(--accent-small\); \}/);
  });

  it('a hovered link in Dark is not orange', () => {
    expect(css).toMatch(/:where\(\[data-theme="dark"\]\) a:hover\s*\{ color: var\(--fg\); \}/);
  });
});

// The design system limits: under 80 per cent in Light and Dark, under 60 in Muted.
describe.each(THEMES)('%s theme: surfaces stay under the HSL saturation limit', (theme) => {
  const SURFACES = ['--bg', '--bg-card', '--neutral-bg', '--code-bg', '--warn-bg', '--pass-bg', '--fail-bg', '--button-bg', '--button-bg-hover'];
  const limit = theme.startsWith('muted') ? 60 : 80;

  it.each(SURFACES)('%s', (tok) => {
    expect(hslSaturation(tokens(theme)[tok]), `${theme} ${tok}`).toBeLessThan(limit);
  });
});

describe.each(['muted-light', 'muted-dark'])('%s theme: accent colours pass the vestibular check', (theme) => {
  it.each(['--accent', '--accent-hover', '--accent-small'])('%s is under 60%% HSL saturation', (tok) => {
    expect(hslSaturation(tokens(theme)[tok]), `${theme} ${tok}`).toBeLessThan(60);
  });
});

describe('VADChecker: light text', () => {
  it('light --fg is not so bright against white that APCA flags it (Lc over 105)', () => {
    // #1A1A1A on white is Lc 109 (HARSH); #2A2A2A is Lc 104.
    expect(tokens('light')['--fg']).not.toBe('#1A1A1A');
    expect(ratio(tokens('light')['--fg'], '#FFFFFF')).toBeGreaterThanOrEqual(14);
  });
});

describe('Architecture guide colour table matches src/styles.css', () => {
  const md = readFileSync(new URL('../docs/architecture-guide.md', import.meta.url), 'utf8');
  const rows = [...md.matchAll(/^\| `(--[\w-]+)`[^|]*\|\s*`(#\w{6})`\s*\|\s*`(#\w{6})`\s*\|\s*`(#\w{6})`\s*\|\s*`(#\w{6})`\s*\|$/gm)];

  it('lists the status, text and button tokens', () => {
    const names = rows.map((r) => r[1]);
    for (const n of ['--fg', '--fg-muted', '--neutral', '--pass', '--fail', '--warn', '--accent-small', '--button-bg', '--button-bg-hover']) {
      expect(names, n).toContain(n);
    }
  });

  it.each(THEMES.map((t, i) => [t, i + 2]))('%s column equals the CSS values', (theme, col) => {
    const t = tokens(theme);
    for (const row of rows) {
      expect(row[col].toUpperCase(), `${row[1]} in ${theme}`).toBe(t[row[1]].toUpperCase());
    }
  });
});

describe.each(THEMES)('%s theme: header logo ring', (theme) => {
  const t = tokens(theme);
  const TILE = '#0C3B64'; // public/favicon.svg tile fill
  it('--fg-muted ring reaches 3:1 against --bg-card', () => {
    expect(ratio(t['--fg-muted'], t['--bg-card'])).toBeGreaterThanOrEqual(3);
  });
  if (theme.endsWith('dark')) {
    it('--fg-muted ring reaches 3:1 against the logo tile', () => {
      expect(ratio(t['--fg-muted'], TILE)).toBeGreaterThanOrEqual(3);
    });
  }
});

describe.each(THEMES)('%s theme: control borders are at least 3:1 (WCAG 1.4.11)', (theme) => {
  const t = tokens(theme);

  it('--fg-muted, the button and dropdown border, on every surface', () => {
    for (const s of ['--bg', '--bg-card', '--neutral-bg']) {
      expect(ratio(t['--fg-muted'], t[s]), s).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('higher contrast and forced colours', () => {
  it.each(['.button', '.theme-select'])('%s draws its border in --fg-muted', (selector) => {
    const rule = css.slice(css.indexOf(`\n${selector} {`));
    expect(rule.slice(0, rule.indexOf('}'))).toMatch(/border:\s*1px solid var\(--fg-muted\)/);
  });

  it.each(['prefers-contrast: more', 'forced-colors: active'])('@media (%s) covers focus, buttons and pills', (query) => {
    const start = css.indexOf(`@media (${query})`);
    expect(start).toBeGreaterThan(-1);
    const block = css.slice(start, css.indexOf('\n}', start));
    for (const s of [':focus-visible', '.icon-button', '.link-button', '.pill', '.queue-stage']) {
      expect(block, s).toContain(s);
    }
  });
});

describe('forced colours primary buttons', () => {
  const start = css.indexOf('@media (forced-colors: active)');
  const block = css.slice(start, css.indexOf('\n}', start));

  it('keeps the highlight fill on hover', () => {
    expect(block).toMatch(/\.button-primary:hover,[^{}]*\{[^}]*background:\s*highlight;[^}]*color:\s*highlighttext;/);
  });

  it('draws a busy primary button as unavailable', () => {
    expect(block).toMatch(/\.button-primary\[aria-disabled="true"\]\s*\{[^}]*color:\s*graytext;/);
  });
});

describe('design system mockup warning tokens match src/styles.css', () => {
  const mockup = readFileSync(new URL('../docs/design-system/mockups/014-four-themes.html', import.meta.url), 'utf8');

  it.each(THEMES)('%s', (theme) => {
    for (const tok of ['--warn', '--warn-bg']) {
      expect(tokens(theme)[tok], tok).toBeDefined();
      expect(tokens(theme, mockup)[tok], tok).toBe(tokens(theme)[tok]);
    }
  });
});
