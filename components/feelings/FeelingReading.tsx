'use client';

import { type ReactNode, type TouchEvent, useRef } from 'react';
import { swipeDelta } from '@/lib/feelings/step';
import { FeelingActions } from './FeelingActions';
import styles from './FeelingReading.module.css';
import { useFeelingSession } from './FeelingSession';
import { FeelingStepCard } from './FeelingStepCard';

interface FeelingReadingProps {
  draft: boolean;
  /** The dua's id in duas.json, when it has a page of its own. */
  duaLink: string | null;
  /** Rendered under the actions: the note about these ayahs. */
  children: ReactNode;
}

/** The card and its actions, rising out of the painting; a swipe across them turns the card. */
export function FeelingReading({ draft, duaLink, children }: FeelingReadingProps) {
  const { move } = useFeelingSession();
  const start = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    start.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const touch = event.changedTouches[0];
    const from = start.current;
    start.current = null;
    if (!touch || !from) return;
    const delta = swipeDelta(touch.clientX - from.x, touch.clientY - from.y);
    if (delta !== null) move(delta);
  };

  return (
    <div className={styles.reading} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <FeelingStepCard draft={draft} duaLink={duaLink} />
      <FeelingActions />
      {children}
    </div>
  );
}
