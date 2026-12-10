import { describe, expect, it } from 'vitest';
import type { DuasFile } from '../content/schemas.ts';
import type { Chapter, Verse } from '../qf/types.ts';
import { buildDuas, duaVerseKeys, nextDuaId } from './build-duas.ts';

const verse = (key: string, translation: string): Verse => {
  const [, number = ''] = key.split(':');
  return {
    key,
    number: Number(number),
    text: 'x',
    words: [],
    translation,
    page: 1,
    juz: 1,
    hizb: 1,
    sajdah: false,
  };
};
const chapter = (number: number, nameSimple: string, nameArabic: string): Chapter => ({
  number,
  nameSimple,
  nameArabic,
  nameTranslated: 'm',
  versesCount: 300,
  revelationPlace: 'makkah',
  revelationOrder: number,
  bismillahPre: true,
  pages: [1, 1],
});

const base = { status: 'draft' as const, when: 'when', note: 'note' };
const file: DuasFile = {
  duas: [
    { ...base, id: 'a', verses: '7:23', title: 'A', who: 'WHO A' },
    { ...base, id: 'b', verses: '20:25-28', title: 'B', who: 'WHO B' },
    { ...base, id: 'c', verses: '2:201', title: 'C', who: 'WHO C', status: 'reviewed' },
    { ...base, id: 'd', verses: '1:6', title: 'D', who: 'AL-FATIHAH', needsOnly: true },
    { ...base, id: 'e', verses: '14:40', title: 'E', who: 'WHO E', needsOnly: true },
    { ...base, id: 'f', verses: '3:8', title: 'F', who: 'WHO F' },
  ],
  needs: [
    { id: 'n1', label: 'N1', chip: 'n1', line: 'l', duas: ['d', 'a', 'f'] },
    { id: 'n2', label: 'N2', chip: 'n2', line: 'l', duas: ['b', 'a', 'c'] },
  ],
  people: [
    { id: 'p1', name: 'Adam', arabic: 'آدم', line: 'l', duas: ['a'] },
    { id: 'p2', name: 'Musa', arabic: 'موسى', line: 'l', duas: ['b'], also: ['e'], salutation: true },
    { id: 'p3', name: 'Helper', arabic: 'ح', line: 'l', duas: ['f', 'b'], startsSupporters: true },
  ],
};
const qf = [
  chapter(1, 'Al-Fatihah', 'الفاتحة'),
  chapter(2, 'Al-Baqarah', 'البقرة'),
  chapter(3, 'Aal-Imran', 'آل عمران'),
  chapter(7, 'Al-Araf', 'الأعراف'),
  chapter(14, 'Ibrahim', 'إبراهيم'),
  chapter(20, 'Ta-Ha', 'طه'),
];
const ayahs = new Map([
  ['7:23', [verse('7:23', 'one')]],
  ['20:25-28', [verse('20:25', 'two'), verse('20:26', 'three')]],
  ['2:201', [verse('2:201', 'four')]],
  ['1:6', [verse('1:6', 'five')]],
  ['14:40', [verse('14:40', 'six')]],
  ['3:8', [verse('3:8', 'seven')]],
]);

describe('duaVerseKeys', () => {
  it('lists each verse key once', () => {
    const twice: DuasFile = {
      ...file,
      duas: [...file.duas, { ...base, id: 'g', verses: '7:23', title: 'G', who: 'W' }],
    };
    expect(duaVerseKeys(twice)).toHaveLength(6);
  });
});

describe('buildDuas', () => {
  const data = buildDuas({ duas: file, qf, ayahs });

  it('writes the ref with an en dash in a range and the surah name from QF', () => {
    expect(data.duas.b?.ref).toBe('Ta-Ha · 20:25–28');
    expect(data.duas.a?.ref).toBe('Al-Araf · 7:23');
  });

  it('keeps the first ayah of a range for the reader and for Save', () => {
    expect(data.duas.b).toMatchObject({ surah: 20, firstAyah: 25, firstKey: '20:25' });
    expect(data.duas.a).toMatchObject({ surah: 7, firstAyah: 23, firstKey: '7:23' });
  });

  it('joins the ayahs of a range into one passage', () => {
    expect(data.duas.b?.ayah.verses).toHaveLength(2);
    expect(data.duas.b?.ayah.translation).toBe('two three');
    expect(data.duas.b?.ayah.key).toBe('20:25-28');
  });

  it('names the person on the eyebrow, or who said it for a needs-only dua, or the surah', () => {
    expect(data.duas.a?.eyebrow).toBe('Adam');
    expect(data.duas.d?.eyebrow).toBe('AL-FATIHAH');
    expect(data.duas.e?.eyebrow).toBe('WHO E');
    expect(data.duas.c?.eyebrow).toBe('Al-Baqarah');
  });

  it("uses the person's Arabic name and salutation, else the surah's Arabic name", () => {
    expect(data.duas.b).toMatchObject({ arabicName: 'موسى', salutation: true });
    expect(data.duas.e).toMatchObject({ arabicName: 'موسى', salutation: true });
    expect(data.duas.d).toMatchObject({ arabicName: 'الفاتحة', salutation: false });
  });

  it('carries the draft flag from the status', () => {
    expect(data.duas.a?.draft).toBe(true);
    expect(data.duas.c?.draft).toBe(false);
  });

  it('orders the prophets view by person, their own duas then the also, without repeats', () => {
    expect(data.orders.prophets).toEqual(['a', 'b', 'e', 'f']);
  });

  it('orders the need view by need, without repeats', () => {
    expect(data.orders.need).toEqual(['d', 'a', 'f', 'b', 'c']);
  });

  it('keeps the people and needs as the content lists them', () => {
    expect(data.people.map((p) => p.id)).toEqual(['p1', 'p2', 'p3']);
    expect(data.people[2]?.startsSupporters).toBe(true);
    expect(data.needs.map((n) => n.duaIds)).toEqual([
      ['d', 'a', 'f'],
      ['b', 'a', 'c'],
    ]);
  });

  it('throws when a dua has no ayahs, so a failed load is never cached', () => {
    expect(() => buildDuas({ duas: file, qf, ayahs: new Map() })).toThrow(/dua "a"/);
  });
});

describe('nextDuaId', () => {
  const orders = { prophets: ['a', 'b', 'e'], need: ['d', 'a', 'b'] };

  it('follows the order of the view', () => {
    expect(nextDuaId(orders, 'prophets', 'a')).toEqual({ id: 'b', view: 'prophets' });
    expect(nextDuaId(orders, 'need', 'a')).toEqual({ id: 'b', view: 'need' });
  });

  it('wraps from the last dua to the first', () => {
    expect(nextDuaId(orders, 'prophets', 'e')).toEqual({ id: 'a', view: 'prophets' });
    expect(nextDuaId(orders, 'need', 'b')).toEqual({ id: 'd', view: 'need' });
  });

  it("uses the other view's order, and says so, when the dua isn't in this one", () => {
    expect(nextDuaId(orders, 'prophets', 'd')).toEqual({ id: 'a', view: 'need' });
  });

  it('is null for a dua in neither', () => {
    expect(nextDuaId(orders, 'prophets', 'zzz')).toBeNull();
  });
});
