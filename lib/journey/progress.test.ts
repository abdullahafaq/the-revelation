import { describe, expect, it } from 'vitest';
import type { JuzMeta } from '../quran/meta.ts';
import type { TodaySeason } from '../today/season.ts';
import { nineGroups } from './__fixtures__/groups.ts';
import { deskLayout } from './layout-desk.ts';
import { doneJuz, groupAt, hintFor, journeyProgress } from './progress.ts';

const none: TodaySeason = { kind: 'none' };
const order = [96, ...Array.from({ length: 113 }, (_, i) => (i >= 95 ? i + 2 : i + 1))];
const groups = [
  { id: 1, items: [96, 68, 73] },
  { id: 2, items: [74, 1, 111, 81] },
];
// Juz n touches only surah n, so a juz is done exactly when that surah is read.
const juzs: JuzMeta[] = Array.from({ length: 30 }, (_, i) => ({
  number: i + 1,
  ranges: [{ surah: i + 1, from: 1, to: 3 }],
}));
const juzGroups = [{ id: 1, items: [1, 2, 3, 4, 5] }];
const base = { mode: 'rev' as const, read: {}, order, groups, juzs, season: none };

describe('journeyProgress (revelation)', () => {
  it('starts at the first surah in revelation order with nothing read', () => {
    const p = journeyProgress(base);
    expect(p.current).toBe(96);
    expect(p.tag).toBe('upNext');
    expect(p.groups[0]).toMatchObject({ read: 0, total: 3, done: false, firstUnread: 96, pct: 0 });
  });

  it('has no current stop and every group done when all 114 are read', () => {
    const read = Object.fromEntries(order.map((n) => [n, 'x']));
    const p = journeyProgress({ ...base, read });
    expect(p.current).toBeNull();
    expect(p.tag).toBeNull();
    expect(p.groups.every((g) => g.done && g.firstUnread === null && g.pct === 100)).toBe(true);
    expect(p.isRead(96)).toBe(true);
  });

  it('points at the first unread surah in order, not by number', () => {
    const at = order.indexOf(9);
    const read = Object.fromEntries(order.slice(0, at).map((n) => [n, 'x']));
    expect(journeyProgress({ ...base, read }).current).toBe(9);
  });

  it('rounds the percentage of a group', () => {
    const p = journeyProgress({ ...base, read: { 96: 'x' } });
    expect(p.groups[0]).toMatchObject({ read: 1, pct: 33, firstUnread: 68 });
  });
});

describe('journeyProgress (juz)', () => {
  const juz = { ...base, mode: 'juz' as const, groups: juzGroups };

  it('marks tonight as current and not read in Ramadan', () => {
    const season: TodaySeason = { kind: 'ramadan', night: 3, year: 1448, preview: false };
    const p = journeyProgress({ ...juz, season, read: { 1: 'x', 2: 'x', 3: 'x' } });
    expect(p.current).toBe(3);
    expect(p.tag).toBe('tonight');
    expect(p.isRead(3)).toBe(false);
    expect(p.isRead(2)).toBe(true);
    expect(p.groups[0]).toMatchObject({ read: 2, firstUnread: 3 });
  });

  it('points at the first juz not done outside Ramadan', () => {
    const p = journeyProgress({ ...juz, read: { 1: 'x' } });
    expect(p.current).toBe(2);
    expect(p.tag).toBe('upNext');
  });

  it('has no current juz once all are done', () => {
    const read = Object.fromEntries(juzs.map((j) => [j.number, 'x']));
    const p = journeyProgress({ ...juz, read });
    expect(p.current).toBeNull();
    expect(p.tag).toBeNull();
  });
});

describe('hintFor and groupAt', () => {
  const layout = deskLayout({
    width: 1440,
    height: 860,
    mode: 'rev',
    current: null,
    stopLabelWidth: () => 120,
    endSign: { name: 'End', year: '632', arabic: false },
    groups: nineGroups(),
  });

  it('counts the group stops past the right edge, then points at the next group', () => {
    const first = hintFor({ layout, x: 0, groupIndex: 0 });
    expect(first?.kind).toBe('more');
    const lastOfGroup = layout.stops.filter((s) => s.group === 0).at(-1);
    const x = (lastOfGroup?.x ?? 0) - layout.viewW + 70;
    expect(hintFor({ layout, x, groupIndex: 0 })).toEqual({ kind: 'next', group: 1 });
  });

  it('shows nothing in the last group at the end of the road', () => {
    expect(hintFor({ layout, x: layout.maxX, groupIndex: 8 })).toBeNull();
  });

  it('finds the group in view from a position along the road', () => {
    expect(groupAt(0, layout)).toBe(0);
    const second = layout.groups[1];
    expect(groupAt((second?.from ?? 0) + 1, layout)).toBe(1);
    expect(groupAt((second?.from ?? 0) - 1, layout)).toBe(0);
    expect(groupAt(layout.trackW + 500, layout)).toBe(8);
  });
});

describe('journeyProgress (juz marked as read)', () => {
  const juzBase = { ...base, mode: 'juz' as const, groups: juzGroups };

  it('counts a juz marked as read as done, without any surah read', () => {
    const p = journeyProgress({ ...juzBase, juzRead: { 2: 'x' } });
    expect(p.isRead(2)).toBe(true);
    expect(p.isRead(1)).toBe(false);
    expect(p.current).toBe(1);
    expect(p.groups[0]).toMatchObject({ read: 1, total: 5 });
  });

  it('moves up next past a marked juz', () => {
    expect(journeyProgress({ ...juzBase, juzRead: { 1: 'x' } }).current).toBe(2);
  });

  it('leaves the revelation road to surahs read', () => {
    expect(journeyProgress({ ...base, juzRead: { 1: 'x' } }).isRead(96)).toBe(false);
  });
});

describe('doneJuz', () => {
  it('is the juz whose surahs are all read together with the juz marked read, each once', () => {
    const done = doneJuz({ 1: 'x', 3: 'x' }, juzs, { 3: 'x', 7: 'x' });
    expect([...done].sort((a, b) => a - b)).toEqual([1, 3, 7]);
  });

  it('is empty with nothing read or marked', () => {
    expect(doneJuz({}, juzs, {}).size).toBe(0);
  });
});
