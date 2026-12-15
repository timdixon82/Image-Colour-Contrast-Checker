import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// The orange is the design system's #EB9C52 (Q-ICCC40). The retired May 2026
// oranges and the softer tan that briefly replaced them must not come back.
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BANNED = /#(D8A97D|D3A070|E5C19F|E8C6A5|ECBB83|F8C48F|E88E38|FF7C00|FF8F1A)\b|\b216[ ,]+169[ ,]+125\b|\b255[ ,]+124[ ,]+0\b/i;

const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
  const path = `${dir}/${e.name}`;
  return e.isDirectory() ? walk(path) : [path];
});

const files = [
  'index.html',
  'privacy.html',
  'public/favicon.svg',
  'public/theme.js',
  'DESIGN_GUIDELINES.md',
  'docs/architecture-guide.md',
  ...walk('src').filter((f) => /\.(js|css|html|svg)$/.test(f) && f !== 'src/brand-orange.test.js'),
];

describe('retired oranges are not used', () => {
  it.each(files)('%s', (file) => {
    expect(readFileSync(join(ROOT, file), 'utf8')).not.toMatch(BANNED);
  });
});
