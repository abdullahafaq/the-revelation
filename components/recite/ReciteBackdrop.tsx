'use client';

import type { ReaderImage } from '@/lib/reader/types';
import styles from './ReciteBackdrop.module.css';

interface ReciteBackdropProps {
  image: ReaderImage;
  /** Stronger veil when showing reading/follow text over the scene. */
  dense?: boolean;
}

/**
 * Full-bleed night-sky or surah scene behind `/recite`, matching AmbientPlayer's soft-focus veil.
 * Crossfades smoothly when the detected or practised surah changes.
 */
export function ReciteBackdrop({ image, dense = false }: ReciteBackdropProps) {
  return (
    <div
      className={styles.scene}
      aria-hidden="true"
      data-dense={dense || undefined}
      style={image.base ? { backgroundColor: image.base } : undefined}
    >
      <div key={image.src} className={styles.layer}>
        <div className={styles.breathe}>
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
      <div className={styles.dim} />
      <div className={styles.veil} />
      <div className={styles.floor} />
    </div>
  );
}
