'use client';

import { AyahText } from '@/components/story/AyahText';
import { PlayAyah } from '@/components/story/PlayAyah';
import { Divider } from '@/components/ui/Divider';
import { DraftLabel } from '@/components/ui/DraftLabel';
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
export function FeelingStepCard({ draft }: { draft: boolean }) {
  const { cards, index, clip, t } = useFeelingSession();
  const card = cards[index];
  if (!card) return null;
  const { occasion, who } = card;
  const isDua = occasion.kind === 'dua';
  const story = occasionCopy(occasion.kind, occasion.source, t.feelings);
  return (
    <article
      className={styles.card}
      aria-live="polite"
      aria-label={
        isDua
          ? fill(t.feelings.duaAria, { who: who ?? '' })
          : fill(t.feelings.ayahAria, { surah: card.surahName, ref: card.key })
      }
    >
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
