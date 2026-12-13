import { type Passage, passageBetween } from './passage.ts';
import type { PractiseData } from './practise-types.ts';

/** What the reader chose on the left of Learn, Recite and Test: a surah, some juz, some pages, or a set. */
export type PassageChoice =
  | { by: 'surah'; surah: number; from: number; to: number }
  | { by: 'juz'; from: number; to: number }
  | { by: 'page'; from: number; to: number }
  | { by: 'set'; id: string };

export type ChooseBy = Exclude<PassageChoice['by'], 'set'>;

/** The ayahs a choice stands for. Pages are null here: only Quran Foundation's page data knows them. */
export function passageOfChoice(
  choice: PassageChoice,
  { juzs, quickSets, surahs }: Pick<PractiseData, 'juzs' | 'quickSets' | 'surahs'>,
): Passage | null {
  if (choice.by === 'page') return null;
  if (choice.by === 'surah') return [{ surah: choice.surah, fromAyah: choice.from, toAyah: choice.to }];
  if (choice.by === 'set') return quickSets.find((set) => set.id === choice.id)?.passage ?? [];
  const first = juzs[choice.from - 1]?.passage[0];
  const last = juzs[choice.to - 1]?.passage.at(-1);
  if (!first || !last) return [];
  const counts = new Map(surahs.map((s) => [s.number, s.versesCount]));
  return passageBetween(
    { surah: first.surah, ayah: first.fromAyah },
    { surah: last.surah, ayah: last.toAyah },
    (n) => counts.get(n),
  );
}

/** The choice that shows a passage from a link, a set or a Progress row, with its From and To where it has them. */
export function choiceOfPassage(
  passage: Passage,
  { juzs, quickSets }: Pick<PractiseData, 'juzs' | 'quickSets'>,
): PassageChoice | null {
  const same = (other: Passage) => JSON.stringify(other) === JSON.stringify(passage);
  const [part] = passage;
  if (part && passage.length === 1) {
    return { by: 'surah', surah: part.surah, from: part.fromAyah, to: part.toAyah };
  }
  const juz = juzs.find((j) => same(j.passage));
  if (juz) return { by: 'juz', from: juz.number, to: juz.number };
  const set = quickSets.find((s) => same(s.passage));
  return set ? { by: 'set', id: set.id } : null;
}
