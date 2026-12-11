import 'server-only';
import { cache } from 'react';
import { copyGroup } from '../content/copy.ts';
import { getSite } from '../content/site.ts';
import { getVerse } from '../qf/content.ts';
import type { ReciteWaitItem } from './types.ts';

/**
 * What Recite shows while its listener downloads: ayahs about the Quran (text from QF by key, rule 2)
 * alternating with short facts from the copy. An ayah QF can't serve is left out, never the page.
 */
export const loadReciteWaitItems = cache(async (): Promise<ReciteWaitItem[]> => {
  const { quran } = getSite();
  const copy = copyGroup('reciteWait');
  const settled = await Promise.allSettled(
    quran.reciteWaitAyahs.map((key) => getVerse(key, { translationId: quran.translationId })),
  );
  const ayahs: ReciteWaitItem[] = settled.flatMap((result) =>
    result.status === 'fulfilled'
      ? [
          {
            kind: 'ayah' as const,
            key: result.value.key,
            arabic: result.value.text,
            translation: result.value.translation,
          },
        ]
      : [],
  );
  const facts: ReciteWaitItem[] = Object.entries(copy)
    .filter(([name]) => /^fact\d+$/.test(name))
    .map(([, text]) => ({ kind: 'fact' as const, text }));
  const items: ReciteWaitItem[] = [];
  for (let i = 0; i < Math.max(ayahs.length, facts.length); i++) {
    const ayah = ayahs[i];
    const fact = facts[i];
    if (ayah) items.push(ayah);
    if (fact) items.push(fact);
  }
  return items;
});
