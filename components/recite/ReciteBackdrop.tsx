'use client';

import type { ReaderImage } from '@/lib/reader/types';
import styles from './ReciteBackdrop.module.css';

interface ReciteBackdropProps {
  image: ReaderImage;
  /** 'center' for orb/start/listening, 'left' for Moment-style Found/Summary, 'dense' for Follow/Practise/Mushaf. */
  variant?: 'center' | 'left' | 'dense';
}

/**
 * Full-bleed night-sky or surah scene behind `/recite` and `/recite/mushaf`, matching AmbientPlayer
 * and Moment's soft-focus veil. Crossfades smoothly when the detected or practised surah changes.
 */
export function ReciteBackdrop({ image, variant = 'center' }: ReciteBackdropProps) {
  return (
    <div
      className={styles.scene}
      aria-hidden="true"
      data-variant={variant}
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
