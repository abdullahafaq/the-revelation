import type { JuzMeta } from '../quran/meta.ts';
import { juzDone } from '../today/portion.ts';
import type { TodaySeason } from '../today/season.ts';
import type { JourneyMode, LayoutGroup, RoadLayout } from './layout-types.ts';

export interface ProgressGroup {
  id: number;
  read: number;
  total: number;
  done: boolean;
  firstUnread: number | null;
  /** Whole percent, 0–100. */
  pct: number;
}

export interface JourneyProgress {
  current: number | null;
  tag: 'upNext' | 'tonight' | null;
  isRead: (id: number) => boolean;
  groups: ProgressGroup[];
}

export interface JourneyProgressInput {
  mode: JourneyMode;
  read: Readonly<Record<number, string>>;
  /** Surahs in revelation order. */
  order: readonly number[];
  groups: readonly { id: number; items: readonly number[] }[];
  juzs: readonly JuzMeta[];
  season: TodaySeason;
  /** Juz the reader marked as read themselves; the juz road counts them as done beside the surahs read. */
  juzRead?: Readonly<Record<number, string>>;
}

/** The juz the juz road counts as done: those whose surahs are all read, and those marked read (D-057). */
export function doneJuz(
  read: Readonly<Record<number, string>>,
  juzs: readonly JuzMeta[],
  juzRead: Readonly<Record<number, string>>,
): Set<number> {
  const done = juzDone(read, juzs);
  for (const key of Object.keys(juzRead)) done.add(Number(key));
  return done;
}

/** Read, current and per-group counts for the road, as the board's curId, isRead and gInfo. */
export function journeyProgress({
  mode,
  read,
  order,
  groups,
  juzs,
  season,
  juzRead = {},
}: JourneyProgressInput): JourneyProgress {
  let current: number | null;
  let tag: JourneyProgress['tag'] = null;
  let isRead: (id: number) => boolean;

  if (mode === 'rev') {
    current = order.find((n) => !read[n]) ?? null;
    if (current !== null) tag = 'upNext';
    isRead = (id) => Boolean(read[id]);
  } else {
    const done = doneJuz(read, juzs, juzRead);
    // Tonight's juz counts as not done, as on Today's road, so it stays the one to read.
    const tonight = season.kind === 'ramadan' ? season.night : null;
    current = tonight ?? juzs.find((j) => !done.has(j.number))?.number ?? null;
    if (current !== null) tag = tonight === null ? 'upNext' : 'tonight';
    isRead = (id) => done.has(id) && id !== tonight;
  }

  return {
    current,
    tag,
    isRead,
    groups: groups.map((g) => {
      const unread = g.items.filter((id) => !isRead(id));
      const total = g.items.length;
      const readCount = total - unread.length;
      return {
        id: g.id,
        read: readCount,
        total,
        done: readCount === total,
        firstUnread: unread[0] ?? null,
        pct: total === 0 ? 0 : Math.round((readCount / total) * 100),
      };
    }),
  };
}

/** Beyond this many px short of the view's right edge, a stop counts as still ahead. */
const HINT_MARGIN = 70;

export type Hint = { kind: 'more'; count: number } | { kind: 'next'; group: number };

/** The desktop hint under the chapter title: stops of this group still ahead, else the next group. */
export function hintFor({
  layout,
  x,
  groupIndex,
}: {
  layout: RoadLayout;
  x: number;
  groupIndex: number;
}): Hint | null {
  const right = x + layout.viewW - HINT_MARGIN;
  const count = layout.stops.filter((s) => s.group === groupIndex && s.x > right).length;
  if (count > 0) return { kind: 'more', count };
  const last = layout.stops.at(-1);
  if (groupIndex < layout.groups.length - 1 && last && last.x > right) {
    return { kind: 'next', group: groupIndex + 1 };
  }
  return null;
}

/**
 * Index of the group in view. `position` is along the road's axis: x + viewW / 2 on desktop,
 * scrollY + viewportH / 2 on mobile, compared with each group's `from`.
 */
export function groupAt(position: number, layout: { groups: readonly LayoutGroup[] }): number {
  let index = 0;
  layout.groups.forEach((g, i) => {
    if (position >= g.from) index = i;
  });
  return index;
}
