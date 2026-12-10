'use client';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { noteHref, readerHref } from '@/lib/quran/route-params';
import styles from './FeelingActions.module.css';
import { useFeelingSession } from './FeelingSession';

/**
 * Next ayah, write about it, read its surah (Comfort board). The last card's primary goes back to the
 * grid; it stays one button so focus is not dropped when the card changes under the reader's key press.
 */
export function FeelingActions() {
  const { cards, index, move, leave, t } = useFeelingSession();
  const card = cards[index];
  if (!card) return null;
  const last = index === cards.length - 1;
  return (
    <div className={styles.actions}>
      <Button
        onClick={last ? leave : () => move(1)}
        iconEnd={last ? undefined : <Icon name="arrow" size={16} />}
      >
        {last ? t.feelings.backToAllButton : t.feelings.nextAyahButton}
      </Button>
      <Button href={noteHref(card.surah, card.firstAyah)} variant="glass">
        {t.feelings.writeAboutAyahButton}
      </Button>
      <Button href={readerHref(card.surah)} variant="link">
        {t.feelings.readWholeSurahButton}
      </Button>
    </div>
  );
}
