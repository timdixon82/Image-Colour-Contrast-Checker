import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// Tim asked for the bright oranges to be removed everywhere and not to come back.
// The orange in use is #D8A97D.
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BANNED = /#(EB9C52|ECBB83|F8C48F|E88E38|FF7C00|FF8F1A)\b|\b235[ ,]+156[ ,]+82\b|\b255[ ,]+124[ ,]+0\b/i;

const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
  const path = `${dir}/${e.name}`;
  return e.isDirectory() ? walk(path) : [path];
});

const files = [
  'index.html',
  'privacy.html',
  'public/favicon.svg',
  'DESIGN_GUIDELINES.md',
  'docs/architecture-guide.md',
  ...walk('src').filter((f) => /\.(js|css|html|svg)$/.test(f) && f !== 'src/brand-orange.test.js'),
];

describe('bright orange is not used', () => {
  it.each(files)('%s', (file) => {
    expect(readFileSync(join(ROOT, file), 'utf8')).not.toMatch(BANNED);
  });
});
