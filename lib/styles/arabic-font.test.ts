import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// A bare [lang="ar"] ties with a component's single class, so the winner depends on the order the
// production CSS chunks load in, and Quran text can silently lose its Hafs font (D-154).
it('keeps the global Arabic font at zero specificity', () => {
  const css = readFileSync('styles/globals.css', 'utf8');
  expect(css).toContain(':where([lang="ar"]) {');
  expect(css).not.toMatch(/^\[lang="ar"\]/m);
});
