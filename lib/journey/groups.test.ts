import { describe, expect, it } from 'vitest';
import { chapterGroups } from './groups.ts';

const chapters = [
  { id: 1, title: 'A long first title', short: null, years: '600', surahs: [3, 1] },
  { id: 2, title: 'A second title', short: 'Second', years: '601–605', surahs: [2] },
];

describe('chapterGroups', () => {
  it("keeps each chapter's stops in road order", () => {
    expect(chapterGroups(chapters).map((g) => [g.id, g.items])).toEqual([
      [1, [3, 1]],
      [2, [2]],
    ]);
  });

  it('names the signpost with the short title when there is one', () => {
    const [first, second] = chapterGroups(chapters);
    expect(first?.signName).toBe(chapters[0]?.title);
    expect(second?.signName).toBe(chapters[1]?.short);
  });

  it("dates the signpost with a range's first year", () => {
    const [first, second] = chapterGroups(chapters);
    expect(first?.signYear).toBe('600');
    expect(second?.signYear).toBe('601');
  });
});
