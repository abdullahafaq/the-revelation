import type { LayoutGroup } from './layout-types.ts';
import { groupAt } from './progress.ts';

/**
 * The groups whose paintings may be requested: the one in view first, then the next one, ahead of
 * time (approval change A). Any other group's painting waits until the road reaches it, as the
 * group in view or the next one, so the page never asks for more than two at once, wherever the
 * reader's place puts the road on load (a stop that opens a chapter shows the last one's tail too).
 */
export function paintingGroups(
  layout: { groups: readonly LayoutGroup[]; viewW: number },
  x: number,
): number[] {
  const inView = groupAt(x + layout.viewW / 2, layout);
  return inView + 1 < layout.groups.length ? [inView, inView + 1] : [inView];
}
