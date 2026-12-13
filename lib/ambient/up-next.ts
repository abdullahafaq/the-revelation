import { nextSurahInOrder } from '../reader/ambient.ts';

export type PlayOrder = 'mushaf' | 'revelation';

/** What ambient plays after this surah: the listener's own queue, then autoplay (D-168). */
export interface UpNext {
  queue: readonly number[];
  autoplay: boolean;
  order: PlayOrder;
}

export const EMPTY_UP_NEXT: UpNext = { queue: [], autoplay: true, order: 'mushaf' };

/** Adds a surah at the end; one already waiting keeps its place. */
export function enqueue(queue: readonly number[], surah: number): readonly number[] {
  return queue.includes(surah) ? queue : [...queue, surah];
}

export function dequeue(queue: readonly number[], surah: number): readonly number[] {
  return queue.includes(surah) ? queue.filter((n) => n !== surah) : queue;
}

/**
 * The queue once a set is started: the rest of the set, then whatever the listener had queued, which
 * is never thrown away. A surah in both keeps its place in the set.
 */
export function queueSet(queue: readonly number[], set: readonly number[]): readonly number[] {
  return [...set.slice(1), ...queue.filter((n) => !set.includes(n))];
}

/** Moves a surah one place up (-1) or down (1); at either end it stays where it is. */
export function moveInQueue(queue: readonly number[], surah: number, dir: 1 | -1): readonly number[] {
  const from = queue.indexOf(surah);
  const to = from + dir;
  if (from === -1 || to < 0 || to >= queue.length) return queue;
  const next = [...queue];
  next.splice(from, 1);
  next.splice(to, 0, surah);
  return next;
}

/** The surah after `surah` in the chosen order, or null after its last one. */
function following(surah: number, order: PlayOrder, revelationOrder: readonly number[]): number | null {
  return nextSurahInOrder(surah, order === 'mushaf' ? 'juz' : 'rev', revelationOrder);
}

export interface Plan {
  /** The surah that comes next, or null after the last one in the order. */
  next: number | null;
  /** Whether it starts by itself: a queued surah always does, the rest only with autoplay on. */
  auto: boolean;
}

/** What comes after `current`: the queue first, then the chosen order. */
export function planNext(state: UpNext, current: number, revelationOrder: readonly number[]): Plan {
  const queued = state.queue[0];
  if (queued !== undefined) return { next: queued, auto: true };
  const next = following(current, state.order, revelationOrder);
  return { next, auto: state.autoplay && next !== null };
}

/** The few surahs autoplay would go on to once the queue is empty, for the Up next panel. */
export function afterQueue(
  state: UpNext,
  current: number,
  revelationOrder: readonly number[],
  count: number,
): number[] {
  const list: number[] = [];
  let at: number | null = state.queue.at(-1) ?? current;
  while (list.length < count) {
    at = following(at, state.order, revelationOrder);
    if (at === null) break;
    list.push(at);
  }
  return list;
}
