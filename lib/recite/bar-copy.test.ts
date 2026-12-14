import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const { recite } = JSON.parse(read('content/copy/en.json')) as { recite: Record<string, string> };

// These are shared by /recite, Practise and the mushaf, but copy is a plain record there, so a string kept in
// Practise's own group goes missing on /recite without a type error.
describe('the recitation bar', () => {
  it.each(['RecitationBar', 'RecitationCustomise', 'RecitedVerses', 'ReciteFollowView'])(
    'finds every string %s uses in the shared recite group',
    (name) => {
      const used = [...read(`components/recite/${name}.tsx`).matchAll(/\bcopy\.(\w+)/g)].map((m) => m[1]);
      expect(used.length).toBeGreaterThan(0);
      expect(used.filter((key) => !(key && key in recite))).toEqual([]);
    },
  );
});
