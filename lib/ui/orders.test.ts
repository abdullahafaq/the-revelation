import { describe, expect, it } from 'vitest';
import { orderTiles, TILES_PER_ROW, tileRows } from './orders.ts';

const chapters = [
  { number: 1, versesCount: 7, revelationPlace: 'makkah' as const },
  { number: 2, versesCount: 286, revelationPlace: 'madinah' as const },
  { number: 3, versesCount: 3, revelationPlace: 'makkah' as const },
];

describe('orderTiles', () => {
  it('places each surah in both orders', () => {
    const tiles = orderTiles(chapters, [3, 1, 2]);
    expect(tiles.map((t) => t.mushaf.col)).toEqual([0, 1, 2]);
    expect(tiles.map((t) => t.revelation.col)).toEqual([1, 2, 0]);
  });

  it('makes longer surahs taller, within the row', () => {
    const [short, long] = orderTiles(chapters, [1, 2, 3]);
    expect(long?.height).toBe(25);
    expect(short?.height).toBeLessThan(long?.height ?? 0);
    expect(short?.height).toBeGreaterThanOrEqual(5);
  });

  it('wraps rows of nineteen', () => {
    const many = Array.from({ length: 114 }, (_, i) => ({
      ...chapters[0],
      number: i + 1,
      versesCount: 5,
      revelationPlace: 'makkah' as const,
    }));
    const tiles = orderTiles(
      many,
      many.map((c) => c.number),
    );
    expect(tiles[TILES_PER_ROW]?.mushaf).toEqual({ col: 0, row: 1 });
    expect(tileRows(114)).toBe(6);
  });
});
