import type { GroupInput } from '../layout-types.ts';

const sizes = [12, 13, 13, 13, 13, 13, 13, 12, 12];

/** Nine groups holding ids 1–114, shuffled so road order differs from id order. */
export function nineGroups(): GroupInput[] {
  const ids = Array.from({ length: 114 }, (_, i) => ((i * 37) % 114) + 1);
  let at = 0;
  return sizes.map((size, i) => {
    const items = ids.slice(at, at + size);
    at += size;
    return { id: i + 1, items, signName: `Group ${i + 1}`, signYear: String(610 + i) };
  });
}

export const endSign = { name: 'End', year: '632', arabic: false };
