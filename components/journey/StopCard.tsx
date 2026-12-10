import type { CSSProperties, Ref } from 'react';
import { Button } from '@/components/ui/Button';
import { DraftLabel } from '@/components/ui/DraftLabel';
import { Icon } from '@/components/ui/Icon';
import { Skeleton } from '@/components/ui/Skeleton';
import type { CardPlace } from '@/lib/journey/card-place';
import type { CardText } from '@/lib/journey/road-model';
import type { StopMark } from '@/lib/journey/stop-mark';
import type { JourneyCopy } from '@/lib/journey/types';
import styles from './StopCard.module.css';

interface StopCardProps {
  id: string;
  /** What it says: a surah, or a juz. */
  card: CardText;
  /** Desktop: where it hangs above the stop. Without it, the card sits at the bottom of the screen (mobile). */
  place?: CardPlace;
  /** The bottom card's Close button. */
  onClose?: () => void;
  /** Only on the juz road. */
  mark?: StopMark | undefined;
  t: JourneyCopy;
  cardRef?: Ref<HTMLDivElement>;
}

/**
 * A stop's card: on desktop hung above it on the road with a dotted leader down to the stop, on
 * mobile at the bottom of the screen above the tab bar, with a Close button. It is a non-modal
 * dialog: it never takes focus, and Tab reaches its links straight after the stops.
 */
export function StopCard({ id, card, place, onClose, mark, t, cardRef }: StopCardProps) {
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
      aria-label={card.aria}
      data-card=""
      data-fixed={place ? undefined : ''}
    >
      {place ? <span className={styles.leader} aria-hidden="true" /> : null}
      {onClose ? (
        <button type="button" className={styles.close} aria-label={t.journey.popCloseAria} onClick={onClose}>
          <Icon name="close" size={12} />
        </button>
      ) : null}
      <p className={styles.kicker}>{card.kicker}</p>
      <p className={styles.title}>
        {card.title}
        {card.arabic ? (
          <>
            {' · '}
            <span
              lang="ar"
              dir="rtl"
              className={card.quran ? `${styles.arabic} ${styles.quran}` : styles.arabic}
            >
              {card.arabic}
            </span>
          </>
        ) : null}
      </p>
      <p className={styles.meta}>{card.meta}</p>
      {card.line ? (
        <p className={styles.line}>
          {card.line}
          {card.lineDraft ? (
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
          href={card.readHref}
          iconEnd={<Icon name="arrow" size={16} />}
          className={styles.read}
        >
          {t.journey.popReadButton}
        </Button>
        {card.storyHref ? (
          <Button variant="link" href={card.storyHref} className={styles.story}>
            {t.journey.popStoryButton}
          </Button>
        ) : null}
        {mark ? (
          mark.pressed === null ? (
            <Skeleton width={110} height={20} shape="text" />
          ) : (
            <Button
              variant="link"
              aria-pressed={mark.pressed}
              onClick={mark.onToggle}
              className={styles.mark}
            >
              {mark.pressed ? t.journey.popMarkNotRead : t.journey.popMarkRead}
            </Button>
          )
        ) : null}
      </div>
    </div>
  );
}
