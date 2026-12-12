import { describe, expect, it } from 'vitest';
import { quotedAyah, whyParagraphs } from './moment-why.ts';

const opener = 'Nothing is recorded.';
const p = (text: string, source: string, verses: string | null = null) => ({ text, source, verses });

describe('whyParagraphs', () => {
  it('puts the surah-wide paragraph first and keeps two', () => {
    const why = whyParagraphs([p('ayah', 'A', '2:1'), p('surah', 'B'), p('more', 'C', '2:2')], {
      known: true,
      opener,
    });
    expect(why.map((w) => w.text)).toEqual(['surah', 'ayah']);
  });

  it('names a shared source once, under the last paragraph', () => {
    const shared = whyParagraphs([p('a', 'A'), p('b', 'A', '2:1')], { known: true, opener });
    expect(shared.map((w) => w.source)).toEqual([null, 'A']);
    const apart = whyParagraphs([p('a', 'A'), p('b', 'B', '2:1')], { known: true, opener });
    expect(apart.map((w) => w.source)).toEqual(['A', 'B']);
    expect(whyParagraphs([p('a', 'A')], { known: true, opener })[0]?.source).toBe('A');
  });

  it('drops the opener only when the heading already says it', () => {
    const behind = [p(`${opener} It came early.`, 'A')];
    expect(whyParagraphs(behind, { known: false, opener })[0]?.text).toBe('It came early.');
    expect(whyParagraphs(behind, { known: true, opener })[0]?.text).toBe(`${opener} It came early.`);
    expect(whyParagraphs([p(opener, 'A')], { known: false, opener })[0]?.text).toBe(opener);
  });
});

describe('quotedAyah', () => {
  it('drops the hizb and sajdah signs and keeps the ayah number apart', () => {
    expect(quotedAyah('۞ w1 w2 1')).toBe('w1 w2 1');
    expect(quotedAyah('w1 w2۩ 1')).toBe('w1 w2 1');
    expect(quotedAyah('w1 w2')).toBe('w1 w2');
  });
});
