import { describe, expect, it } from 'vitest';
import { getRevelationOrder } from '@/lib/content/revelation-order';
import { afterQueue, dequeue, EMPTY_UP_NEXT, enqueue, moveInQueue, planNext, queueSet } from './up-next.ts';

const rev = getRevelationOrder();

describe('the queue', () => {
  it('adds at the end, once', () => {
    expect(enqueue([1, 2], 3)).toEqual([1, 2, 3]);
    expect(enqueue([1, 2], 1)).toEqual([1, 2]);
  });

  it('removes a surah and leaves the rest in order', () => {
    expect(dequeue([1, 2, 3], 2)).toEqual([1, 3]);
    expect(dequeue([1], 9)).toEqual([1]);
  });

  it('moves one place and stays put at either end', () => {
    expect(moveInQueue([1, 2, 3], 2, -1)).toEqual([2, 1, 3]);
    expect(moveInQueue([1, 2, 3], 2, 1)).toEqual([1, 3, 2]);
    expect(moveInQueue([1, 2, 3], 1, -1)).toEqual([1, 2, 3]);
    expect(moveInQueue([1, 2, 3], 3, 1)).toEqual([1, 2, 3]);
    expect(moveInQueue([1, 2, 3], 9, 1)).toEqual([1, 2, 3]);
  });
});

describe('queueSet', () => {
  it('plays the set first and then what was already queued', () => {
    expect(queueSet([], [93, 97, 108])).toEqual([97, 108]);
    expect(queueSet([36, 97, 2], [93, 97, 108])).toEqual([97, 108, 36, 2]);
  });
});

describe('planNext', () => {
  it('plays the queue first, even with autoplay off', () => {
    expect(planNext({ ...EMPTY_UP_NEXT, queue: [36, 1] }, 67, rev)).toEqual({ next: 36, auto: true });
    expect(planNext({ queue: [36], autoplay: false, order: 'mushaf' }, 67, rev)).toEqual({
      next: 36,
      auto: true,
    });
  });

  it('then follows mushaf order by default, or revelation order when chosen', () => {
    expect(planNext(EMPTY_UP_NEXT, 67, rev)).toEqual({ next: 68, auto: true });
    expect(planNext({ ...EMPTY_UP_NEXT, order: 'revelation' }, 96, rev)).toEqual({ next: 68, auto: true });
  });

  it('with autoplay off still names the next surah, but does not start it', () => {
    expect(planNext({ ...EMPTY_UP_NEXT, autoplay: false }, 67, rev)).toEqual({ next: 68, auto: false });
  });

  it('stops after the last surah of either order', () => {
    expect(planNext(EMPTY_UP_NEXT, 114, rev)).toEqual({ next: null, auto: false });
    expect(planNext({ ...EMPTY_UP_NEXT, order: 'revelation' }, 110, rev)).toEqual({
      next: null,
      auto: false,
    });
  });
});

describe('afterQueue', () => {
  it('carries on from the last queued surah', () => {
    expect(afterQueue({ ...EMPTY_UP_NEXT, queue: [2, 50] }, 67, rev, 3)).toEqual([51, 52, 53]);
    expect(afterQueue(EMPTY_UP_NEXT, 112, rev, 3)).toEqual([113, 114]);
  });
});
