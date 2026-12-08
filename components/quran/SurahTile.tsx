import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { QuranIndexCopy } from '@/lib/quran/index-types';
import type { SurahCard } from '@/lib/quran/index-view';
import { ordinal } from '@/lib/text/ordinal';
import { fill } from '@/lib/text/template';
import styles from './SurahTile.module.css';

interface SurahTileProps {
  card: SurahCard;
  /** Position in its list, for the staggered entrance (capped by the CSS). */
  index: number;
  t: QuranIndexCopy['quran'];
}

function StoryBadge({ t, className }: { t: QuranIndexCopy['quran']; className: string | undefined }) {
  return (
    <span className={[styles.story, className].join(' ')} title={t.storyBadgeTitle}>
      <Icon name="quran" size={11} />
      {t.storyBadge}
    </span>
  );
}

/** One surah in the index (QuranIndex board): a tall card at 1440, a row at 390. */
export function SurahTile({ card, index, t }: SurahTileProps) {
  const era = card.place === 'makkah' ? t.filterMakkan : t.filterMadani;
  const values = { era, n: card.versesCount, ordinal: ordinal(card.revealed) };
  const state = card.done ? t.cardAriaRead : card.inProgress ? t.cardAriaInProgress : '';
  return (
    <Link
      href={`/quran/${card.number}`}
      className={styles.tile}
      style={{ '--i': Math.min(index, 14) } as CSSProperties}
    >
      <span className={styles.num}>
        <span className={styles.number}>
          <span className="visually-hidden">{t.cardSurahLabel} </span>
          {card.number}
        </span>
        {card.done ? (
          <span className={styles.done} aria-hidden="true">
            <Icon name="check" size={10} />
          </span>
        ) : null}
        {card.hasStory ? <StoryBadge t={t} className={styles.storyWide} /> : null}
      </span>
      <span lang="ar" dir="rtl" className={styles.arabic} aria-hidden="true">
        {card.nameArabic}
      </span>
      <span className={styles.en}>
        <span className={styles.name}>{card.name}</span>
        {card.hasStory ? <StoryBadge t={t} className={styles.storyNarrow} /> : null}
      </span>
      <span className={styles.meaning}>{card.meaning}</span>
      <span className={styles.meta}>
        {fill(t.cardMeta, values)}
        {state ? <span className="visually-hidden">{state}</span> : null}
      </span>
      {card.inProgress ? (
        <span className={styles.progress} style={{ width: `${card.pct}%` }} aria-hidden="true" />
      ) : null}
    </Link>
  );
}
