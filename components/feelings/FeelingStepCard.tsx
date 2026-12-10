'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { AyahText } from '@/components/story/AyahText';
import { PlayAyah } from '@/components/story/PlayAyah';
import { Divider } from '@/components/ui/Divider';
import { DraftLabel } from '@/components/ui/DraftLabel';
import { duaHref } from '@/lib/quran/route-params';
import { fill } from '@/lib/text/template';
import { useFeelingSession } from './FeelingSession';
import styles from './FeelingStepCard.module.css';

/** The occasion's heading and its source line, by the kind of occasion. */
function occasionCopy(
  kind: 'story' | 'about' | 'dua',
  source: string | null,
  t: ReturnType<typeof useFeelingSession>['t']['feelings'],
): { heading: string; source: string } {
  if (kind === 'story')
    return { heading: t.storyHeadStory, source: fill(t.storySource, { source: source ?? '' }) };
  if (kind === 'dua') return { heading: t.storyHeadDua, source: t.duaSource };
  return { heading: t.storyHeadSurah, source: source ?? '' };
}

/** The ivory reading card (Comfort board): one ayah, its recitation, and the story of when it came down. */
export function FeelingStepCard({ draft, duaLink }: { draft: boolean; duaLink: string | null }) {
  const { cards, index, clip, t } = useFeelingSession();
  const card = cards[index];
  const ref = useRef<HTMLElement>(null);
  const arrived = useRef(false);

  // A new card that starts above the viewport (the old one was long) is brought back into view.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once for each new card.
  useEffect(() => {
    if (!arrived.current) {
      arrived.current = true;
      return;
    }
    const el = ref.current;
    if (!el || el.getBoundingClientRect().top >= 0) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ block: 'start', behavior: reduced ? 'auto' : 'smooth' });
  }, [index]);

  if (!card) return null;
  const { occasion, who } = card;
  const isDua = occasion.kind === 'dua';
  const story = occasionCopy(occasion.kind, occasion.source, t.feelings);
  const label = isDua
    ? fill(t.feelings.duaAria, { who: who ?? '' })
    : fill(t.feelings.ayahAria, { surah: card.surahName, ref: card.key });
  return (
    <article ref={ref} className={styles.card} aria-label={label}>
      {/* Announces which card this is, not its whole text. */}
      <p className="visually-hidden" role="status">
        {label}
      </p>
      {/* Keyed by step, so each new card fades in rather than swapping. */}
      <div className={styles.step} key={index}>
        <span className={styles.eyebrow}>
          {isDua
            ? t.feelings.duaEyebrow
            : fill(t.feelings.ayahEyebrow, { surah: card.surahName, key: card.key })}
        </span>
        <AyahText
          ayah={card.ayah}
          arabicClassName={styles.arabic}
          translationClassName={styles.translation}
          tone="ivory"
        >
          <div className={styles.rule} aria-hidden="true">
            <Divider />
          </div>
        </AyahText>
        {isDua && who ? <span className={styles.who}>{who}</span> : null}
        {isDua && duaLink ? (
          <Link href={duaHref(duaLink)} className={styles.duaLink}>
            {t.feelings.seeDuaLink}
          </Link>
        ) : null}
        <PlayAyah ayah={card.ayah} clip={clip} size="key" tone="ink" t={t} />
        <div className={styles.hair} aria-hidden="true" />
        <section className={styles.story} aria-label={story.heading}>
          <p className={styles.storyHead}>{story.heading}</p>
          <p className={styles.storyText}>{occasion.text}</p>
          <p className={styles.source}>
            <span>{story.source}</span>
            {draft ? <DraftLabel>{t.feelings.draftBadge}</DraftLabel> : null}
          </p>
        </section>
      </div>
    </article>
  );
}
