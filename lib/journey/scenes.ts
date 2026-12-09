import type { LayoutGroup } from './layout-types.ts';
import { groupAt } from './progress.ts';

/**
 * The groups whose paintings may be requested, the one in view first, then the next one, then any
 * other group within one view of the part of the road on screen (approval change A).
 */
export function paintingGroups(
  layout: { groups: readonly LayoutGroup[]; viewW: number },
  x: number,
): number[] {
  const { groups, viewW } = layout;
  const inView = groupAt(x + viewW / 2, layout);
  const out = [inView];
  if (inView + 1 < groups.length) out.push(inView + 1);
  groups.forEach((g, i) => {
    const end = groups[i + 1]?.from ?? Number.POSITIVE_INFINITY;
    if (!out.includes(i) && g.from < x + 2 * viewW && end > x - viewW) out.push(i);
  });
  return out;
}
