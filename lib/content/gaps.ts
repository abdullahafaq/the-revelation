import { SURAH_COUNT } from '../quran/verse-key.ts';
import type { ContentBundle } from './references.ts';
import type { Chapter, SurahStory } from './schemas.ts';

// The owner's writing to-do list, printed by `pnpm content:check --report`.

const YEAR = /\b(6[0-4]\d)\b/g;

/** Every CE year from 600 to 649 mentioned in a surah's own text. */
export function yearsMentioned(surah: SurahStory): number[] {
  const texts = [surah.line, surah.short, surah.moment?.year, ...surah.behind.map((p) => p.text)];
  const years = new Set<number>();
  for (const text of texts) {
    for (const match of text?.matchAll(YEAR) ?? []) years.add(Number(match[1]));
  }
  return [...years].sort((a, b) => a - b);
}

/** A year (which runs from y to y+1) fits a chapter if it overlaps the chapter's [start, end). */
export function yearFitsChapter(year: number, chapter: Pick<Chapter, 'start' | 'end'>): boolean {
  return year + 1 > chapter.start && year < chapter.end;
}

/** Collapses [1, 2, 3, 5] into "1–3, 5". */
export function formatRanges(numbers: readonly number[]): string {
  const sorted = [...numbers].sort((a, b) => a - b);
  const parts: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === (sorted[j] ?? 0) + 1) j++;
    parts.push(j === i ? `${sorted[i]}` : `${sorted[i]}–${sorted[j]}`);
    i = j + 1;
  }
  return parts.join(', ') || 'none';
}

export function contentGapReport(content: ContentBundle): string {
  const surahs = [...content.surahs.values()];
  const all = Array.from({ length: SURAH_COUNT }, (_, i) => i + 1);
  const withLine = surahs.filter((s) => s.line.length > 0).map((s) => s.number);
  const withBehind = surahs.filter((s) => s.behind.length > 0).map((s) => s.number);
  const reviewed = surahs.filter((s) => s.status === 'reviewed').length;
  const chapters = new Map(content.chapters.map((c) => [c.id, c]));

  const lines = [
    '### Surahs',
    `- Story line: **${withLine.length} of ${SURAH_COUNT}**${withLine.length < SURAH_COUNT ? ` (missing: ${formatRanges(all.filter((n) => !withLine.includes(n)))})` : ''}`,
    `- "The story behind it": **${withBehind.length} of ${SURAH_COUNT}** (have it: ${formatRanges(withBehind)})`,
    `- Reviewed: ${reviewed} of ${surahs.length}; the rest are drafts`,
    '',
    "### Years that don't fit the Journey chapter",
  ];

  const misfits = surahs.flatMap((surah) => {
    const chapter = chapters.get(surah.chapter);
    if (!chapter) return [];
    return yearsMentioned(surah)
      .filter((year) => !yearFitsChapter(year, chapter))
      .map(
        (year) =>
          `- Surah ${surah.number}: mentions ${year}, but chapter ${chapter.id} "${chapter.title}" is ${chapter.years}`,
      );
  });
  lines.push(...(misfits.length > 0 ? misfits : ['- none found']), '', '### Feelings');

  const duaIds = new Set(content.duas.duas.map((d) => d.id));
  for (const slug of content.feelingsIndex) {
    const feeling = content.feelings.get(slug);
    if (!feeling) continue;
    const gaps: string[] = [];
    if (!feeling.dua.link || !duaIds.has(feeling.dua.link)) {
      gaps.push(`its dua (${feeling.dua.verses}) isn't in duas.json, so it can't link to the Duas page`);
    }
    const unsourced = feeling.steps.filter((s) => s.occasion.kind === 'about').map((s) => s.verses);
    if (unsourced.length > 0)
      gaps.push(`no reported occasion for ${unsourced.join(', ')} (shown as "about this ayah")`);
    if (gaps.length > 0) lines.push(`- ${feeling.label}: ${gaps.join('; ')}`);
  }

  lines.push('', '### Duas');
  const listed = new Set([...content.duas.needs, ...content.duas.people].flatMap((g) => g.duas));
  const orphans = content.duas.duas.filter((d) => !listed.has(d.id)).map((d) => d.id);
  const unsourcedDuas = content.duas.duas.filter((d) => !d.source).map((d) => d.id);
  lines.push(
    `- Note has a source: **${content.duas.duas.length - unsourcedDuas.length} of ${content.duas.duas.length}**${unsourcedDuas.length > 0 ? ` (missing: ${unsourcedDuas.join(', ')})` : ''}`,
    `- Not under any need or person: ${orphans.length > 0 ? orphans.join(', ') : 'none'}`,
  );

  return lines.join('\n');
}
