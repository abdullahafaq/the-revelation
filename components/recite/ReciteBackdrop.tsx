'use client';

import type { ReaderImage } from '@/lib/reader/types';
import styles from './ReciteBackdrop.module.css';

interface ReciteBackdropProps {
  /** Null draws the plain background instead of a painting (the mushaf's Plain choice). */
  image: ReaderImage | null;
}

/**
 * Full-bleed painting behind `/recite/mushaf`, using AmbientPlayer's
 * soft-focus oval veil so the warm painting stays visible and sharp around the edges.
 */
export function ReciteBackdrop({ image }: ReciteBackdropProps) {
  if (!image) return <div className={styles.scene} aria-hidden="true" data-plain="true" data-recite-scene />;
  return (
    <div
      className={styles.scene}
      aria-hidden="true"
      data-recite-scene
      style={image.base ? { backgroundColor: image.base } : undefined}
    >
      <div key={image.src} className={styles.layer}>
        <div className={styles.frame}>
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
