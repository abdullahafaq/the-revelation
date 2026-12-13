import { fill } from '../text/template.ts';
import { countAyahs, type Passage } from './passage.ts';

type Names = (surah: number) => string | undefined;

/** "Al-Mulk 1–30", "Al-Mulk 1 to Al-Qalam 16", or "3 verses" for ayahs picked here and there. */
export function passageLabel(passage: Passage, nameOf: Names, copy: Record<string, string>): string {
  const [first] = passage;
  const last = passage.at(-1);
  if (!first || !last) return '';
  const one = (surah: number, ayah: number) =>
    fill(copy.passageOne ?? '', { surah: nameOf(surah) ?? surah, ayah });
  if (passage.length === 1) {
    return first.fromAyah === first.toAyah
      ? one(first.surah, first.fromAyah)
      : fill(copy.passagePart ?? '', {
          surah: nameOf(first.surah) ?? first.surah,
          from: first.fromAyah,
          to: first.toAyah,
        });
  }
  const unbroken = passage.every((part, i) => {
    const before = passage[i - 1];
    return !before || (part.surah === before.surah + 1 && part.fromAyah === 1);
  });
  return unbroken
    ? fill(copy.passageAcross ?? '', {
        from: one(first.surah, first.fromAyah),
        to: one(last.surah, last.toAyah),
      })
    : fill(copy.passageScattered ?? '', { n: countAyahs(passage) });
}
