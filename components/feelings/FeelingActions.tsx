'use client';

import { useEffect, useRef, useState } from 'react';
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
  const row = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(true);

  // While the row is held at the bottom of the screen its last pixel falls outside this root. At rest
  // it is all inside, and the backdrop goes: off the card it would show as a pale box.
  useEffect(() => {
    if (!row.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(entry !== undefined && entry.intersectionRatio < 1),
      { rootMargin: '0px 0px -1px 0px', threshold: 1 },
    );
    observer.observe(row.current);
    return () => observer.disconnect();
  }, []);

  const card = cards[index];
  if (!card) return null;
  const last = index === cards.length - 1;
  return (
    <div ref={row} className={styles.actions} data-stuck={stuck || undefined}>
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
