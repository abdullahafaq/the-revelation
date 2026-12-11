'use client';

import type { ReaderImage } from '@/lib/reader/types';
import styles from './ReciteBackdrop.module.css';

interface ReciteBackdropProps {
  /** Null draws the plain background instead of a painting (the mushaf's Plain choice). */
  image: ReaderImage | null;
  /** 'center' for orb/start/listening/mushaf, 'left' for Moment-style Found/Summary. */
  variant?: 'center' | 'left';
  /** Holds the painting still: behind the mushaf a slow breathing motion pulls the eye off the text. */
  still?: boolean;
}

/**
 * Full-bleed daylight or surah painting behind `/recite` and `/recite/mushaf`, using AmbientPlayer's
 * soft-focus oval veil so the warm painting stays visible and sharp around the edges.
 */
export function ReciteBackdrop({ image, variant = 'center', still = false }: ReciteBackdropProps) {
  if (!image) return <div className={styles.scene} aria-hidden="true" data-plain="true" data-recite-scene />;
  return (
    <div
      className={styles.scene}
      aria-hidden="true"
      data-recite-scene
      data-variant={variant}
      style={image.base ? { backgroundColor: image.base } : undefined}
    >
      <div key={image.src} className={styles.layer}>
        <div className={styles.breathe} data-still={still || undefined}>
          <picture>
            {image.portrait ? <source media="(max-width: 743px)" srcSet={image.portrait} /> : null}
            <img
              src={image.src}
              alt=""
              width={image.width}
              height={image.height}
              className={styles.image}
              style={image.focal ? { objectPosition: image.focal } : undefined}
            />
          </picture>
        </div>
      </div>
      <div className={styles.veil} />
      <div className={styles.floor} />
    </div>
  );
}
