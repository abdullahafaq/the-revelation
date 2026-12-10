import type { ChapterMeta } from '../quran/meta.ts';
import { readerHref } from '../quran/route-params.ts';
import { ordinal } from '../text/ordinal.ts';

interface LlmsSurah {
  number: number;
  line: string;
}

interface LlmsFullInput {
  site: { name: string; url: string; description: string };
  surahs: readonly LlmsSurah[];
  meta: readonly ChapterMeta[];
  order: readonly number[];
}

/**
 * Generates `public/llms-full.txt` from static content (no QF calls, no Quran text):
 * all 114 surahs with their canonical URL, revelation place, order, ayah count, and one-line story.
 */
export function buildLlmsFull({ site, surahs, meta, order }: LlmsFullInput): string {
  const base = site.url.replace(/\/$/, '');
  const metaByNumber = new Map(meta.map((m) => [m.number, m]));
  const storyByNumber = new Map(surahs.map((s) => [s.number, s]));
  const revealedAt = new Map(order.map((n, i) => [n, i + 1]));

  const lines: string[] = [
    `# ${site.name} — All 114 Surahs`,
    '',
    `> ${site.description}`,
    '',
    'Quran text, translation, tafsir and recitation are fetched from the Quran Foundation API. Revelation order follows Tanzil. Each surah story below is our own summary of classical sources and is open to correction.',
    '',
    `See ${base}/llms.txt for an overview of the site and ${base}/sources for how stories are sourced.`,
    '',
    '## Surahs (1–114)',
    '',
  ];

  const sorted = [...meta].sort((a, b) => a.number - b.number);
  for (const chapter of sorted) {
    const m = metaByNumber.get(chapter.number);
    const story = storyByNumber.get(chapter.number);
    const era = m?.revelationPlace === 'madinah' ? 'Madani' : 'Makkan';
    const rev = revealedAt.get(chapter.number);
    const revText = rev ? `revealed ${ordinal(rev)}` : '';
    const details = [era, revText, `${chapter.versesCount} ayahs`].filter(Boolean).join(', ');
    const url = `${base}${readerHref(chapter.number)}`;
    const summary = story?.line ? `: ${story.line}` : '';
    lines.push(`- [Surah ${chapter.number}](${url}) (${details})${summary}`);
  }

  lines.push('');
  return lines.join('\n');
}
