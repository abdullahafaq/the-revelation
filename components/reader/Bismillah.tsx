import styles from './Bismillah.module.css';

interface BismillahProps {
  src: string;
  width: number;
  height: number;
  alt: string;
  translation: string;
}

/**
 * The bismillah calligraphy over its translation. The image is drawn as a mask filled with the
 * reader's Arabic ink, so Night gets a light version without a second asset.
 */
export function Bismillah({ src, width, height, alt, translation }: BismillahProps) {
  return (
    <div className={styles.bismillah}>
      <span
        role="img"
        aria-label={alt}
        className={styles.art}
        style={{
          maskImage: `url(${src})`,
          WebkitMaskImage: `url(${src})`,
          aspectRatio: `${width} / ${height}`,
        }}
      />
      <p translate="no" className={`${styles.translation} notranslate`}>
        {translation}
      </p>
    </div>
  );
}
