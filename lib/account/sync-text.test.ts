import { describe, expect, it } from 'vitest';
import type { SyncPlan } from '@/lib/progress/sync';
import { offerLine, resultLine, type SyncText } from './sync-text.ts';

// Placeholder templates: the tests check which parts are picked and joined, never the wording.
const t: SyncText = {
  syncBookmarkOne: 'B1',
  syncBookmarkMany: 'B{n}',
  syncNoteOne: 'N1',
  syncNoteMany: 'N{n}',
  syncSessionOffer: 'S@{key}',
  syncSessionResult: 'S',
  syncOfferJoin: '{a} | {b}',
  syncResultJoin: '{a}, {b}',
  syncResultDone: 'done[{items}]',
  syncResultFailed: 'failed[{items}]',
  syncResultBoth: '{done} + {failed}',
  syncResultStopped: 'stopped[{n}/{total}]',
  syncResultNothing: 'nothing',
};

const note = (key: string) => ({ key, text: 'a long enough note', updatedAt: '2026-12-01T00:00:00.000Z' });

describe('offerLine', () => {
  it('lists bookmarks, notes and the place to continue, skipping what is empty', () => {
    const plan: SyncPlan = {
      bookmarks: ['1:1', '2:255', '68:4'],
      notes: [note('1:1'), note('2:2')],
      session: { surah: 68, ayah: 4, at: '2026-12-01T00:00:00.000Z' },
    };
    expect(offerLine(plan, t)).toBe('B3 | N2 | S@68:4');
    expect(offerLine({ bookmarks: ['1:1'], notes: [], session: null }, t)).toBe('B1');
    expect(offerLine({ bookmarks: [], notes: [note('1:1')], session: null }, t)).toBe('N1');
    expect(offerLine({ bookmarks: [], notes: [], session: null }, t)).toBe('');
  });
});

describe('resultLine', () => {
  const zero = { bookmarks: 0, notes: 0, session: 0 } as const;

  it('names what went across', () => {
    expect(
      resultLine({ done: { bookmarks: 3, notes: 2, session: 1 }, failed: zero, stopped: false }, t),
    ).toBe('done[B3, N2, S]');
  });

  it('names what did not, after what did', () => {
    expect(
      resultLine({ done: { ...zero, bookmarks: 1 }, failed: { ...zero, notes: 2 }, stopped: false }, t),
    ).toBe('done[B1] + failed[N2]');
  });

  it('says so when nothing went across', () => {
    const failed = { bookmarks: 2, notes: 0, session: 1 } as const;
    expect(resultLine({ done: zero, failed, stopped: false }, t)).toBe('nothing');
    expect(resultLine({ done: zero, failed, stopped: true }, t)).toBe('nothing');
  });

  it('says how far a run got when Quran ID stopped answering partway', () => {
    const result = {
      done: { ...zero, bookmarks: 64 },
      failed: { bookmarks: 236, notes: 1, session: 1 },
      stopped: true,
    } as const;
    expect(resultLine(result, t)).toBe('stopped[64/302]');
  });
});
