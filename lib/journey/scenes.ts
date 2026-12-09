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
  return paintingFrom(groupAt(x + layout.viewW / 2, layout), layout.groups.length);
}

/** The paintings for a chapter already chosen: it first, then the next one when there is one. */
export function paintingFrom(group: number, count: number): number[] {
  return group + 1 < count ? [group, group + 1] : [group];
}
