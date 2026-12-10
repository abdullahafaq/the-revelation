import styles from './WelcomeBackdrop.module.css';

interface WelcomeBackdropProps {
  src: string;
  portrait: string | null;
  width: number;
  height: number;
}

/** The dawn painting behind /welcome, dimmed towards its edges so the text never sits on a bright patch. */
export function WelcomeBackdrop({ src, portrait, width, height }: WelcomeBackdropProps) {
  return (
    <div className={styles.backdrop} aria-hidden="true">
      <picture>
        {portrait ? <source media="(max-width: 743px)" srcSet={portrait} /> : null}
        <img
          className={styles.painting}
          src={src}
          width={width}
          height={height}
          alt=""
          fetchPriority="high"
          loading="eager"
          decoding="async"
        />
      </picture>
      <div className={styles.scrim} />
      <div className={styles.floor} />
      <div className={styles.vignette} />
    </div>
  );
}
