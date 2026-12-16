import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** Runs public/theme.js against a stand-in page. */
function run(saved, prefersDark) {
  const root = { dataset: {} };
  const store = new Map(saved ? [['td-theme', saved]] : []);
  const window = { matchMedia: () => ({ matches: prefersDark }) };
  const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  runInNewContext(read('public/theme.js'), { document: { documentElement: root }, window, localStorage });
  return { root, store, api: window.tdTheme };
}

describe('theme.js', () => {
  it('applies a saved theme, else follows the operating system', () => {
    expect(run('muted-dark', false).root.dataset.theme).toBe('muted-dark');
    expect(run(null, true).root.dataset.theme).toBe('dark');
    expect(run('nonsense', false).root.dataset.theme).toBe('light');
  });

  it('saves the chosen theme', () => {
    const { api, store } = run(null, false);
    api.set('muted-light');
    expect(store.get('td-theme')).toBe('muted-light');
  });

  it.each(['index.html', 'privacy.html'])('%s loads it first, before any stylesheet', (page) => {
    // Leave out comments by splitting on their marks: this reads our own two
    // pages, and pattern matching on HTML is flagged by code scanning.
    const html = read(page).toLowerCase().split('<!--')
      .map((part, i) => (i ? part.slice(part.indexOf('-->') + 3) : part)).join('');
    const firstScript = html.split('<').find((part) => part.startsWith('script'));
    expect(firstScript).toMatch(/^script src="theme\.js">/);
    expect(html.indexOf('theme.js')).toBeLessThan(html.indexOf('stylesheet'));
  });

  it.each(['index.html', 'privacy.html'])('%s does not allow inline scripts', (page) => {
    expect(read(page).match(/script-src [^;]*/)[0]).not.toContain("'unsafe-inline'");
  });
});
