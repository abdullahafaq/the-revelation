// The "Two orders" card: 114 tiles, one per surah, in mushaf or revelation order (Landing board).

export const TILES_PER_ROW = 19;
const ROW_HEIGHT = 30;
export const TILE_GAP = 2;
const MIN_TILE = 5;
const MAX_TILE = ROW_HEIGHT - 5;

export interface OrderTile {
  surah: number;
  place: 'makkah' | 'madinah';
  /** Grid cell in each order. */
  mushaf: { col: number; row: number };
  revelation: { col: number; row: number };
  /** Tile height in px; longer surahs stand taller (square root of the ayah count). */
  height: number;
}

const cell = (index: number) => ({ col: index % TILES_PER_ROW, row: Math.floor(index / TILES_PER_ROW) });

export function orderTiles(
  chapters: readonly { number: number; versesCount: number; revelationPlace: 'makkah' | 'madinah' }[],
  revelationOrder: readonly number[],
): OrderTile[] {
  const longest = Math.max(1, ...chapters.map((c) => c.versesCount));
  return chapters.map((chapter, index) => ({
    surah: chapter.number,
    place: chapter.revelationPlace,
    mushaf: cell(index),
    revelation: cell(Math.max(0, revelationOrder.indexOf(chapter.number))),
    height: Math.round(
      MIN_TILE + (Math.sqrt(chapter.versesCount) / Math.sqrt(longest)) * (MAX_TILE - MIN_TILE),
    ),
  }));
}

export function tileRows(count: number): number {
  return Math.ceil(count / TILES_PER_ROW);
}

export const TILE_ROW_HEIGHT = ROW_HEIGHT;
