import type { CSSProperties, Ref } from 'react';
import { Button } from '@/components/ui/Button';
import { DraftLabel } from '@/components/ui/DraftLabel';
import { Icon } from '@/components/ui/Icon';
import type { CardPlace } from '@/lib/journey/card-place';
import type { JourneyCopy, JourneySurah } from '@/lib/journey/types';
import { readerHref, storyHref } from '@/lib/quran/route-params';
import { ordinal } from '@/lib/text/ordinal';
import { fill } from '@/lib/text/template';
import styles from './StopCard.module.css';

interface StopCardProps {
  id: string;
  surah: JourneySurah;
  chapterTitle: string;
  /** The stop is the reader's current one ("Up next · …" in the kicker). */
  current: boolean;
  /** Desktop: where it hangs above the stop. Without it, the card sits at the bottom of the screen (mobile). */
  place?: CardPlace;
  /** The bottom card's Close button. */
  onClose?: () => void;
  t: JourneyCopy;
  cardRef?: Ref<HTMLDivElement>;
}

/**
 * A stop's card: on desktop hung above it on the road with a dotted leader down to the stop, on
 * mobile at the bottom of the screen above the tab bar, with a Close button. It is a non-modal
 * dialog: it never takes focus, and Tab reaches its links straight after the stops.
 */
export function StopCard({ id, surah, chapterTitle, current, place, onClose, t, cardRef }: StopCardProps) {
  const style = place
    ? ({
        left: place.left,
        top: place.top,
        '--line-x': `${place.lineX}px`,
        '--line-h': `${place.lineH}px`,
      } as CSSProperties)
    : undefined;
  return (
    <div
      ref={cardRef}
      id={id}
      className={place ? styles.card : `${styles.card} ${styles.bottom}`}
      style={style}
      role="dialog"
      aria-label={fill(t.journey.popAria, { surah: surah.name, meaning: surah.meaning })}
      data-card=""
      data-fixed={place ? undefined : ''}
    >
      {place ? <span className={styles.leader} aria-hidden="true" /> : null}
      {onClose ? (
        <button type="button" className={styles.close} aria-label={t.journey.popCloseAria} onClick={onClose}>
          <Icon name="close" size={12} />
        </button>
      ) : null}
      <p className={styles.kicker}>
        {current ? fill(t.journey.popKickerUpNext, { title: chapterTitle }) : chapterTitle}
      </p>
      <p className={styles.title}>
        {surah.name} ·{' '}
        <span lang="ar" dir="rtl" className={styles.arabic}>
          {surah.nameArabic}
        </span>
      </p>
      <p className={styles.meta}>
        {fill(t.journey.popMeta, {
          meaning: surah.meaning,
          n: surah.ayahs,
          min: surah.minutes,
          ordinal: ordinal(surah.ordinal),
        })}
      </p>
      {surah.line ? (
        <p className={styles.line}>
          {surah.line}
          {surah.lineDraft ? (
            <>
              {' '}
              <DraftLabel>{t.common.draftLabel}</DraftLabel>
            </>
          ) : null}
        </p>
      ) : null}
      <div className={styles.actions}>
        <Button
          size="sm"
          href={readerHref(surah.number)}
          iconEnd={<Icon name="arrow" size={16} />}
          className={styles.read}
        >
          {t.journey.popReadButton}
        </Button>
        {surah.hasStory ? (
          <Button variant="link" href={storyHref(surah.number)} className={styles.story}>
            {t.journey.popStoryButton}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
