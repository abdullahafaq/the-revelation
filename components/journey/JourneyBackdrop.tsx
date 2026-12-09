'use client';

import { type CSSProperties, useCallback, useEffect, useState } from 'react';
import type { TodayImage } from '@/lib/today/types';
import styles from './JourneyBackdrop.module.css';

export interface JourneyScene {
  key: string;
  image: TodayImage;
}

interface JourneyBackdropProps {
  scenes: readonly JourneyScene[];
  /** Scenes that may be downloaded now, the one in view first (approval change A). */
  wanted: readonly string[];
  /** The scene in view, or null before the road has been placed. */
  active: string | null;
}

// Each scene's dim is a token named after its image key (JR_DIM), falling back to the board's 0.1.
const dimOf = (key: string): CSSProperties => ({
  opacity: `var(--journey-dim-${key.replaceAll('.', '-')}, var(--journey-dim))`,
});

/**
 * The painted backdrop: one painting per scene, cross-fading as the chapter in view changes. A
 * painting is only requested once it's wanted, and then kept, so scrolling back costs nothing.
 */
export function JourneyBackdrop({ scenes, wanted, active }: JourneyBackdropProps) {
  const [requested, setRequested] = useState<readonly string[]>([]);
  const [loaded, setLoaded] = useState<readonly string[]>([]);

  const markLoaded = useCallback((key: string) => {
    setLoaded((before) => (before.includes(key) ? before : [...before, key]));
  }, []);

  useEffect(() => {
    setRequested((before) => {
      const more = wanted.filter((key) => !before.includes(key));
      return more.length ? [...before, ...more] : before;
    });
  }, [wanted]);

  return (
    <div className={styles.backdrop} aria-hidden="true">
      {scenes.map(({ key, image }) =>
        requested.includes(key) ? (
          <picture key={key}>
            {image.portrait ? <source media="(max-width: 767px)" srcSet={image.portrait} /> : null}
            <img
              alt=""
              decoding="async"
              fetchPriority={key === active ? 'high' : 'low'}
              className={
                key === active && loaded.includes(key) ? `${styles.scene} ${styles.on}` : styles.scene
              }
              onLoad={() => markLoaded(key)}
              // The src is set here, once the img sits in its <picture> beside the portrait
              // <source>: WebKit fetches an img's src as soon as it's set, so a src set by React
              // before the img is attached downloads the landscape file too (approval change A).
              // A painting already in the memory cache can finish before onLoad is attached. Only
              // once: this callback is new on every render, so an update each time would loop.
              ref={(img) => {
                if (!img) return;
                if (!img.hasAttribute('src')) img.src = image.src;
                if (img.complete && img.naturalWidth > 0 && !loaded.includes(key)) markLoaded(key);
              }}
            />
          </picture>
        ) : null,
      )}
      <div className={styles.dim} style={active ? dimOf(active) : undefined} />
      <div className={styles.top} />
      <div className={styles.head} />
      <div className={styles.bottom} />
      <div className={styles.foot} />
    </div>
  );
}
