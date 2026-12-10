'use client';

import type { MouseEvent } from 'react';
import { AyahText } from '@/components/story/AyahText';
import { Icon } from '@/components/ui/Icon';
import { openDua } from '@/lib/duas/hash-nav';
import type { DuaView } from '@/lib/duas/types';
import { duaHref } from '@/lib/quran/route-params';
import styles from './DuaCard.module.css';
import { useDuasSession } from './DuasSession';

interface DuaCardProps {
  dua: DuaView;
  /** The prophets' cards lead with the moment it was said; the needs' with who said it. */
  variant: 'person' | 'need';
  top: string;
}

/** One dua in a list (Duas board): the words and where they are from. Opens the dua's reading card. */
export function DuaCard({ dua, variant, top }: DuaCardProps) {
  const { rememberScroll } = useDuasSession();
  // A plain click opens the card in-page with a flagged history entry, so closing steps back to the
  // list (hash-nav.ts); a modified click (new tab, new window) keeps the link's own behaviour.
  const open = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    rememberScroll();
    openDua(dua.id);
  };
  return (
    <a href={duaHref(dua.id)} className={styles.card} data-variant={variant} onClick={open}>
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
