import { clampPos, type StoryPos } from './navigate.ts';

const INTEGER = /^-?\d+$/;

function intParam(raw: string | null, fallback: number): number {
  if (raw === null || !INTEGER.test(raw)) return fallback;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : fallback;
}

/** The place in `location.search`; anything missing or junk becomes the start, then it is clamped. */
export function parseStoryParams(search: string, counts: number[]): StoryPos {
  const params = new URLSearchParams(search);
  return clampPos({ part: intParam(params.get('part'), 1), idx: intParam(params.get('step'), 0) }, counts);
}

/** The query that holds a place; empty at the very start so the plain URL stays canonical. */
export function storyParams(pos: StoryPos): string {
  if (pos.part === 1 && pos.idx === 0) return '';
  return `?part=${pos.part}&step=${pos.idx}`;
}
