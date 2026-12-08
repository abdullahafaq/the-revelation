import { getImage } from '@/lib/content/images';
import styles from './CalligraphyTitle.module.css';

interface CalligraphyTitleProps {
  imageKey: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string | undefined;
  /** Above-the-fold titles load eagerly and first. */
  priority?: boolean;
}

/** Calligraphy is always an image from content/images.json, never typed text; its alt text names the heading. */
export function CalligraphyTitle({
  imageKey,
  as: Heading = 'h2',
  className,
  priority = false,
}: CalligraphyTitleProps) {
  const { src, width, height, alt } = getImage(imageKey);
  return (
    <Heading className={[styles.title, className].filter(Boolean).join(' ')}>
      {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
      <img
        className={styles.image}
        src={src}
        width={width}
        height={height}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    </Heading>
  );
}
