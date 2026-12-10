import styles from './QuranIdButton.module.css';

export interface QuranIdArt {
  src: string;
  width: number;
  height: number;
}

interface QuranIdButtonProps {
  href: string;
  /** "Sign in with Quran ID": the kit requires this exact accessible name. */
  label: string;
  /** One of the partner kit's SVGs, never rebuilt or recoloured (`brand.quran-id-button-*`). */
  art: QuranIdArt;
  /** Which focus colour the kit asks for: the surface the button sits on. */
  surface: 'light' | 'dark';
  className?: string;
}

/**
 * QF's own "Sign in with Quran ID" button: the supplied artwork at 48px, hover/press/focus as the
 * partner kit specifies. A plain link, because signing in is a full navigation to `/api/auth/login`.
 */
export function QuranIdButton({ href, label, art, surface, className }: QuranIdButtonProps) {
  return (
    <a
      href={href}
      className={`${styles.button} ${surface === 'dark' ? styles.onDark : styles.onLight} ${className ?? ''}`}
    >
      {/* biome-ignore lint/performance/noImgElement: an SVG at its own size; next/image adds nothing here */}
      <img src={art.src} width={art.width} height={art.height} alt={label} className={styles.art} />
    </a>
  );
}

/** The button's footprint for skeletons, so the row keeps its size while the account loads. */
export function QuranIdButtonGhost({ className }: { className?: string }) {
  return <span aria-hidden="true" className={`${styles.ghost} ${className ?? ''}`} />;
}
