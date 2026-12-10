'use client';

import { AyahText } from '@/components/story/AyahText';
import { Icon } from '@/components/ui/Icon';
import type { DuaView } from '@/lib/duas/types';
import { duaHref } from '@/lib/quran/route-params';
import styles from './DuaCard.module.css';
import { useDuasSession } from './DuasSession';

interface DuaCardProps {
  dua: DuaView;
  /** The prophets' cards lead with the moment it was said; the needs' with who said it. */
  variant: 'person' | 'need';
  top: string;
  /** What a screen reader hears for the whole card, since its text is Arabic and English together. */
  label: string;
}

/** One dua in a list (Duas board): the words and where they are from. Opens the dua's reading card. */
export function DuaCard({ dua, variant, top, label }: DuaCardProps) {
  const { rememberScroll } = useDuasSession();
  return (
    <a
      href={duaHref(dua.id)}
      className={styles.card}
      data-variant={variant}
      aria-label={label}
      onClick={rememberScroll}
    >
      <span className={styles.top}>{top}</span>
      <AyahText
        ayah={dua.ayah}
        arabicClassName={styles.arabic}
        translationClassName={styles.translation}
        tone="ivory"
      />
      <span className={styles.foot}>
        <span className={styles.ref}>{dua.ref}</span>
        <span className={styles.disc} aria-hidden="true">
          <Icon name="play" size={11} />
        </span>
      </span>
    </a>
  );
}
