import { describe, expect, it } from 'vitest';
import type { Goal } from '../progress/types.ts';
import { getChapterMeta, getJuzMeta } from '../quran/chapters.ts';
import { juzDone, type PortionInput, todaysPortion } from './portion.ts';

const ayahCounts = getChapterMeta().map((c) => c.versesCount);
const juzs = getJuzMeta();
const createdAt = '2026-12-01T00:00:00.000Z';
const at = '2026-12-01T10:00:00.000Z';
const readUpTo = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, at]));

const portion = (patch: Partial<PortionInput>) =>
  todaysPortion({
    goal: null,
    read: {},
    last: null,
    date: new Date(2026, 11, 9, 12),
    ayahCounts,
    juzs,
    juzDone: new Set(),
    ...patch,
  });

describe('todaysPortion', () => {
  it('reads the next unread surah with no goal, as a surah a day', () => {
    const p = portion({ read: readUpTo(2) });
    expect(p).toMatchObject({ kind: 'surah', start: { surah: 3, ayah: 1 }, end: { surah: 3, ayah: 200 } });
    expect(p).toMatchObject({ ayahs: 200, minutes: 50 });
  });

  it('starts again at Al-Fatihah once everything is read', () => {
    expect(portion({ read: readUpTo(114) })).toMatchObject({ kind: 'surah', start: { surah: 1, ayah: 1 } });
  });

  it('gives at least a minute for a short surah', () => {
    expect(portion({ read: readUpTo(107) })).toMatchObject({ start: { surah: 108 }, minutes: 1 });
  });

  it('splits the next juz into seven days, Saturday first and Friday last', () => {
    const goal: Goal = { kind: 'juz', createdAt };
    const saturday = portion({ goal, date: new Date(2026, 11, 12, 9) });
    expect(saturday).toMatchObject({ kind: 'juz', juz: 1, day: 1, start: { surah: 1, ayah: 1 } });
    const friday = portion({ goal, date: new Date(2026, 11, 11, 9) });
    expect(friday).toMatchObject({ kind: 'juz', juz: 1, day: 7, end: { surah: 2, ayah: 141 } });
    expect(portion({ goal, juzDone: new Set([1, 2]) })).toMatchObject({ juz: 3 });
  });

  it('crosses from one surah into the next', () => {
    // Juz 1 is 148 ayahs: 22 a day, so Saturday runs from 1:1 into Al-Baqarah.
    const p = portion({ goal: { kind: 'juz', createdAt }, date: new Date(2026, 11, 12, 9) });
    expect(p).toMatchObject({ start: { surah: 1, ayah: 1 }, end: { surah: 2, ayah: 15 }, ayahs: 22 });
  });

  it('spreads the whole Quran over the chosen months', () => {
    const p = portion({ goal: { kind: 'months', months: 6, createdAt }, read: readUpTo(1) });
    expect(p).toMatchObject({ kind: 'months', start: { surah: 2, ayah: 1 }, ayahs: 35, minutes: 9 });
  });

  it('picks up at the last session at my own pace, clamped to the surah', () => {
    const goal: Goal = { kind: 'own', createdAt };
    expect(portion({ goal, last: { surah: 68, ayah: 4, at } })).toEqual({
      kind: 'own',
      start: { surah: 68, ayah: 4 },
    });
    expect(portion({ goal, last: { surah: 1, ayah: 99, at } })).toEqual({
      kind: 'own',
      start: { surah: 1, ayah: 7 },
    });
    expect(portion({ goal, read: readUpTo(3) })).toEqual({ kind: 'own', start: { surah: 4, ayah: 1 } });
  });
});

describe('juzDone', () => {
  it('needs every surah a juz touches', () => {
    expect(juzDone({ 2: at }, juzs).has(1)).toBe(false);
    expect(juzDone(readUpTo(2), juzs).has(1)).toBe(true);
    expect(juzDone(readUpTo(2), juzs).has(3)).toBe(false);
    expect(juzDone(readUpTo(114), juzs).size).toBe(30);
  });
});
