import type { AmbientBackdrop } from '@/lib/progress/types';
import type { ReaderImage } from '@/lib/reader/types';
import styles from './AmbientScene.module.css';

interface AmbientSceneProps {
  image: ReaderImage;
  backdrop: AmbientBackdrop;
  /** How much black lies over the painting, 0 to 1 (Brightness). */
  shade: number;
}

/** The painting behind ambient's words: breathing slowly, softened behind them, dimmed on request. */
export function AmbientScene({ image, backdrop, shade }: AmbientSceneProps) {
  return (
    <div
      className={styles.scene}
      data-backdrop={backdrop}
      aria-hidden="true"
      style={image.base ? { backgroundColor: image.base } : undefined}
    >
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
      <div className={styles.dim} />
      <div className={styles.glow} />
      {backdrop === 'clear' ? null : <div className={styles.veil} />}
      {shade > 0 ? <div className={styles.shade} style={{ opacity: shade }} /> : null}
    </div>
  );
}
