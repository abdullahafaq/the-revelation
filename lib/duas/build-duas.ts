import type { DuasFile } from '../content/schemas.ts';
import type { Chapter, Verse } from '../qf/types.ts';
import { parseVerseKey } from '../quran/verse-key.ts';
import type { StoryAyah } from '../story/types.ts';
import type { DuasData, DuasViewName, DuaView } from './types.ts';

const EN_DASH = '–';

export interface DuasInput {
  duas: DuasFile;
  /** QF's surah names, English and Arabic. */
  qf: readonly Chapter[];
  /** Each dua's verse key → its ayahs from QF. */
  ayahs: ReadonlyMap<string, readonly Verse[]>;
}

/** Every verse key the page shows, each once. */
export function duaVerseKeys(duas: DuasFile): string[] {
  return [...new Set(duas.duas.map((dua) => dua.verses))];
}

function unique(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** Each dua once, in the order of its person's list: their own duas, then those that are also theirs. */
function peopleOrder(duas: DuasFile): string[] {
  return unique(duas.people.flatMap((person) => [...person.duas, ...(person.also ?? [])]));
}

/**
 * The dua "Next dua" opens after `id`, wrapping from the last to the first, and the view whose
 * order it used. That is the view you are in, unless the dua isn't listed there (a needs-only dua
 * reached from a link), when it is the other view: the page then switches to it, so every next
 * keeps to one order and the list you return to is the dua's own. Null for an id in neither.
 */
export function nextDuaId(
  orders: Readonly<Record<DuasViewName, readonly string[]>>,
  view: DuasViewName,
  id: string,
): { id: string; view: DuasViewName } | null {
  const used: DuasViewName = orders[view].includes(id) ? view : view === 'prophets' ? 'need' : 'prophets';
  const order = orders[used];
  const at = order.indexOf(id);
  const next = at === -1 ? undefined : order[(at + 1) % order.length];
  return next === undefined ? null : { id: next, view: used };
}

/** The people, the needs and every dua from our content and QF's names and ayahs (pure). */
export function buildDuas({ duas, qf, ayahs }: DuasInput): DuasData {
  const chapters = new Map(qf.map((c) => [c.number, c]));
  const personOf = new Map<string, (typeof duas.people)[number]>();
  for (const person of duas.people) {
    for (const id of [...person.duas, ...(person.also ?? [])])
      if (!personOf.has(id)) personOf.set(id, person);
  }

  const view = (dua: DuasFile['duas'][number]): DuaView => {
    const range = parseVerseKey(dua.verses);
    const verses = ayahs.get(dua.verses);
    if (!range || !verses || verses.length === 0) throw new Error(`No ayahs loaded for dua "${dua.id}"`);
    const chapter = chapters.get(range.surah);
    const surahName = chapter?.nameSimple ?? String(range.surah);
    const key = dua.verses.replace('-', EN_DASH);
    const person = personOf.get(dua.id);
    const ayah: StoryAyah = {
      key: dua.verses,
      ref: `${surahName} ${key}`,
      verses: [...verses],
      translation: verses.map((v) => v.translation).join(' '),
      clause: null,
    };
    let eyebrow = surahName;
    if (dua.needsOnly) eyebrow = dua.who;
    else if (person) eyebrow = person.name;
    return {
      id: dua.id,
      draft: dua.status === 'draft',
      title: dua.title,
      who: dua.who,
      when: dua.when,
      note: dua.note,
      ayah,
      ref: `${surahName} · ${key}`,
      surah: range.surah,
      firstAyah: range.from,
      firstKey: `${range.surah}:${range.from}`,
      arabicName: person?.arabic ?? chapter?.nameArabic ?? '',
      salutation: person?.salutation ?? false,
      eyebrow,
    };
  };

  return {
    people: duas.people.map((p) => ({
      id: p.id,
      name: p.name,
      arabic: p.arabic,
      line: p.line,
      salutation: p.salutation ?? false,
      startsSupporters: p.startsSupporters ?? false,
      duaIds: p.duas,
    })),
    needs: duas.needs.map(({ id, label, chip, line, duas: duaIds }) => ({ id, label, chip, line, duaIds })),
    duas: Object.fromEntries(duas.duas.map((dua) => [dua.id, view(dua)])),
    orders: { prophets: peopleOrder(duas), need: unique(duas.needs.flatMap((need) => need.duas)) },
  };
}
