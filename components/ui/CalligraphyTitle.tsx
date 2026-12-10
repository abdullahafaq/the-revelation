import { getImage } from '@/lib/content/images';
import styles from './CalligraphyTitle.module.css';

interface CalligraphyTitleProps {
  imageKey: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string | undefined;
}

/** Calligraphy is always a single-colour SVG mask from content/images.json, coloured via currentColor. */
export function CalligraphyTitle({ imageKey, as: Heading = 'h2', className }: CalligraphyTitleProps) {
  const { src, width, height, alt } = getImage(imageKey);
  return (
    <Heading className={[styles.title, className].filter(Boolean).join(' ')}>
      <span
        role="img"
        aria-label={alt}
        className={styles.image}
        style={{
          maskImage: `url(${src})`,
          WebkitMaskImage: `url(${src})`,
          aspectRatio: `${width} / ${height}`,
        }}
      />
    </Heading>
  );
}
