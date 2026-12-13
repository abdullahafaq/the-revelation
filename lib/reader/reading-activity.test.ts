import { describe, expect, it } from 'vitest';
import { createReadingTracker, DWELL_MS, IDLE_MS, isInReadingArea, mergeAyahs } from './reading-activity.ts';

const OPEN = { open: true, playing: false };
const SHUT = { open: false, playing: false };
const PLAYING = { open: true, playing: true };

type Tracker = ReturnType<typeof createReadingTracker>;

/** A visit that is open from 0, and a clock that looks every second, as the hook does. */
function visit(state = OPEN) {
  const tracker = createReadingTracker(0);
  tracker.look(0, state);
  return tracker;
}
function lookEverySecond(tracker: Tracker, from: number, to: number, state = OPEN) {
  for (let now = from + 1000; now <= to; now += 1000) tracker.look(now, state);
}

describe('mergeAyahs', () => {
  it('joins neighbours, in any order and with repeats', () => {
    expect(mergeAyahs(18, [3, 1, 2, 7, 2, 10, 9])).toEqual(['18:1-3', '18:7', '18:9-10']);
    expect(mergeAyahs(18, [4])).toEqual(['18:4']);
    expect(mergeAyahs(18, [])).toEqual([]);
  });
});

describe('isInReadingArea', () => {
  it('needs half the ayah, or half the area for one too long to fit', () => {
    expect(isInReadingArea(0.5, 40, 600)).toBe(true);
    expect(isInReadingArea(0.4, 40, 600)).toBe(false);
    expect(isInReadingArea(0.1, 300, 600)).toBe(true);
    expect(isInReadingArea(0.1, 0, 0)).toBe(false);
  });
});

describe('an ayah', () => {
  it('counts once it has stayed long enough, and only once a visit', () => {
    const tracker = visit();
    tracker.enter(1, 0);
    tracker.look(DWELL_MS - 1, OPEN);
    expect(tracker.take()?.ayahs).toEqual([]);
    tracker.look(DWELL_MS, OPEN);
    expect(tracker.take()?.ayahs).toEqual([1]);
    tracker.leave(1, 2000);
    tracker.enter(1, 3000);
    tracker.look(6000, OPEN);
    expect(tracker.take()?.ayahs).toEqual([]);
  });

  it('passed over by a scroll or a jump does not count', () => {
    const tracker = visit();
    for (let ayah = 1; ayah <= 100; ayah += 1) {
      tracker.enter(ayah, ayah * 20);
      tracker.leave(ayah, ayah * 20 + 300);
    }
    tracker.enter(200, 2500);
    tracker.look(2500 + DWELL_MS, OPEN);
    expect(tracker.take()?.ayahs).toEqual([200]);
  });

  it('starts over when it leaves and comes back', () => {
    const tracker = visit();
    tracker.enter(1, 0);
    tracker.leave(1, 1000);
    tracker.enter(1, 1100);
    tracker.look(2000, OPEN);
    expect(tracker.take()?.ayahs).toEqual([]);
  });

  it('counts when it leaves between two looks, having stayed', () => {
    const tracker = visit();
    tracker.enter(5, 0);
    tracker.leave(5, 1600);
    expect(tracker.take()).toEqual({ seconds: 1, ayahs: [5] });
  });

  it('counts with every other ayah of a short surah on one screen, with no scroll', () => {
    const tracker = visit();
    for (const ayah of [1, 2, 3, 4]) tracker.enter(ayah, 0);
    lookEverySecond(tracker, 0, 3000);
    expect(tracker.take()).toEqual({ seconds: 3, ayahs: [1, 2, 3, 4] });
  });

  it('does not count behind a dialog or in a hidden tab', () => {
    const tracker = visit(SHUT);
    tracker.enter(1, 0);
    lookEverySecond(tracker, 0, 10_000, SHUT);
    expect(tracker.take()).toBeNull();
    tracker.look(10_000, OPEN);
    tracker.look(10_000 + DWELL_MS, OPEN);
    expect(tracker.take()?.ayahs).toEqual([1]);
  });
});

describe('time', () => {
  it('stops a minute after the last input, and starts again with the next', () => {
    const tracker = visit();
    lookEverySecond(tracker, 0, 10 * IDLE_MS);
    expect(tracker.take()?.seconds).toBe(IDLE_MS / 1000);
    tracker.input(10 * IDLE_MS);
    tracker.look(10 * IDLE_MS + 4000, OPEN);
    expect(tracker.take()?.seconds).toBe(4);
  });

  it('runs on with no input while the recitation plays', () => {
    const tracker = visit(PLAYING);
    lookEverySecond(tracker, 0, 3 * IDLE_MS, PLAYING);
    expect(tracker.take()?.seconds).toBe((3 * IDLE_MS) / 1000);
  });

  it('counts up to the moment the tab is hidden, and nothing after', () => {
    const tracker = visit();
    tracker.look(2500, SHUT);
    lookEverySecond(tracker, 2500, 20_500, SHUT);
    expect(tracker.take()?.seconds).toBe(2);
  });

  it('never turns a long gap (a sleeping laptop) into reading', () => {
    const tracker = visit(PLAYING);
    tracker.look(8 * 3_600_000, PLAYING);
    expect(tracker.take()?.seconds).toBeLessThanOrEqual(5);
  });

  it('carries part seconds over, so none are lost or counted twice', () => {
    const tracker = visit();
    tracker.look(1600, OPEN);
    expect(tracker.take()?.seconds).toBe(1);
    tracker.look(2000, OPEN);
    expect(tracker.take()?.seconds).toBe(1);
    expect(tracker.take()).toBeNull();
  });
});
