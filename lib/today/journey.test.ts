import { describe, expect, it } from 'vitest';
import { journeyCard } from './journey.ts';

const at = '2026-12-01T10:00:00.000Z';
// A small made-up order: chapter 1 holds 96, 68, 73, 74; chapter 2 holds 1, 111, 81.
const order = [96, 68, 73, 74, 1, 111, 81];
const chapterOf = new Map([
  [96, 1],
  [68, 1],
  [73, 1],
  [74, 1],
  [1, 2],
  [111, 2],
  [81, 2],
]);
const none = { kind: 'none' } as const;

describe('journeyCard', () => {
  it('waits at the first stop before anything is read', () => {
    expect(journeyCard({ read: {}, order, chapterOf, season: none, juzDone: new Set() })).toMatchObject({
      kind: 'revelation',
      surah: 96,
      started: false,
      chapter: 1,
      stop: 1,
      stops: 4,
      road: [
        { done: false, current: true },
        { done: false, current: false },
        { done: false, current: false },
        { done: false, current: false },
      ],
    });
  });

  it('moves to the next chapter and keeps the window inside it', () => {
    const read = { 96: at, 68: at, 73: at, 74: at, 1: at, 111: at };
    const card = journeyCard({ read, order, chapterOf, season: none, juzDone: new Set() });
    expect(card).toMatchObject({ surah: 81, started: true, chapter: 2, stop: 3, stops: 3 });
    expect(card.road.map((s) => s.current)).toEqual([false, false, true]);
  });

  it('stays on the last stop once everything is read', () => {
    const read = Object.fromEntries(order.map((n) => [n, at]));
    expect(journeyCard({ read, order, chapterOf, season: none, juzDone: new Set() })).toMatchObject({
      surah: 81,
    });
  });

  it('shows the 30 nights in Ramadan, tonight current and never done', () => {
    const season = { kind: 'ramadan', night: 30, year: 1448, preview: false } as const;
    const card = journeyCard({ read: {}, order, chapterOf, season, juzDone: new Set([1, 30]) });
    expect(card.kind).toBe('ramadan');
    expect(card.road).toHaveLength(30);
    expect(card.road[0]).toEqual({ done: true, current: false });
    expect(card.road[29]).toEqual({ done: false, current: true });
  });
});
