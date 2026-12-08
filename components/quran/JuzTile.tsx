import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { QuranIndexCopy } from '@/lib/quran/index-types';
import type { JuzCard } from '@/lib/quran/index-view';
import { ayahHash } from '@/lib/quran/route-params';
import { fill } from '@/lib/text/template';
import styles from './JuzTile.module.css';

interface JuzTileProps {
  card: JuzCard;
  t: QuranIndexCopy['quran'];
}

/** One juz (QuranIndex board, Juz view): its name, the surahs it spans, and Tonight/Continue. */
export function JuzTile({ card, t }: JuzTileProps) {
  const first = card.ranges[0];
  const href = first ? `/quran/${first.surah}${first.from > 1 ? ayahHash(first.from) : ''}` : '/quran/1';
  const state = card.done ? t.juzAriaRead : card.pct > 0 ? t.juzAriaStarted : '';
  return (
    <Link
      href={href}
      className={[styles.tile, card.badge ? styles.current : ''].join(' ')}
      style={{ '--i': Math.min(card.number - 1, 14) } as CSSProperties}
    >
      <span className={styles.head}>
        <span className={styles.titles}>
          <span className={styles.label}>
            {fill(t.juzLabel, { n: card.number })}
            <span className="visually-hidden">{fill(t.juzNameHidden, { name: card.transliteration })}</span>
          </span>
          {card.name ? (
            <span lang="ar" dir="rtl" className={styles.name} aria-hidden="true">
              {card.name}
            </span>
          ) : null}
        </span>
        {card.done ? (
          <span className={styles.done} aria-hidden="true">
            <Icon name="check" size={11} />
          </span>
        ) : null}
      </span>
      <span className={styles.parts}>
        {card.ranges.map((range) => (
          <span key={`${range.surah}:${range.from}`} className={styles.part}>
            <span className={styles.partName}>{range.surahName}</span>
            <span className={styles.range}>
              {fill(t.cardRange, { n: range.surah, from: range.from, to: range.to })}
            </span>
          </span>
        ))}
        {card.more > 0 ? <span className={styles.more}>{fill(t.juzMore, { n: card.more })}</span> : null}
      </span>
      {state ? <span className="visually-hidden">{state}</span> : null}
      {card.badge ? (
        <span className={styles.badge}>
          <span className={styles.badgeDot} aria-hidden="true" />
          {card.badge === 'tonight' ? t.badgeTonight : t.badgeContinue}
        </span>
      ) : null}
      {!card.done && card.pct > 0 ? (
        <span className={styles.progress} style={{ width: `${card.pct}%` }} aria-hidden="true" />
      ) : null}
    </Link>
  );
}
