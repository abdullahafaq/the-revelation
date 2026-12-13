import type { CSSProperties, ReactNode } from 'react';
import { getImage } from '@/lib/content/images';
import { type HeroGeometry, type HeroSize, heroGeometry } from '@/lib/ui/hero';
import styles from './PaintedHero.module.css';

interface PaintedHeroProps {
  /** A scene key in content/images.json; its 9:16 version is used below 744px. */
  imageKey: string;
  size?: HeroSize;
  /** The hero's text (title, eyebrow, lead); it sits on the painting in --on-art. */
  children: ReactNode;
  /** Load the painting eagerly with high priority: set it for the page's LCP hero. */
  priority?: boolean;
  /** `tight` starts the text just under the nav, for a hero that opens with a row of controls; `snug` sits between it and the default; `short` also closes up under the text, for cards that rise onto the painting. */
  pad?: 'tight' | 'snug' | 'short';
  /** Deeper top-to-bottom scrim for pages with bright daylight paintings. */
  shade?: 'deep';
  /** Ambient's Soft focus, lighter: the painting melts out of focus behind the words, with no edge and no oval. */
  soft?: boolean;
  /** `words` drops the size's minimum height, so the page starts right under the text; the painting keeps its size. */
  fit?: 'words';
}

function vars(prefix: string, g: HeroGeometry): Record<string, string> {
  return {
    [`--${prefix}-hero`]: `${g.heroHeight}px`,
    [`--${prefix}-paint`]: `${g.paintHeight}px`,
    [`--${prefix}-fade`]: `${g.fadeStart}%`,
    [`--${prefix}-fade-a`]: `${Math.max(g.fadeMid - 12, g.fadeStart)}%`,
    [`--${prefix}-fade-b`]: `${Math.min(g.fadeMid + 14, 100)}%`,
  };
}

/** A painting at the top of an app page that fades into the ivory page (DESIGN.md §1). */
export function PaintedHero({
  imageKey,
  size = 'page',
  children,
  priority = false,
  pad,
  shade,
  soft = false,
  fit,
}: PaintedHeroProps) {
  const image = getImage(imageKey);
  const style = {
    ...vars('d', heroGeometry(size, 'desktop')),
    ...vars('m', heroGeometry(size, 'mobile')),
    ...(image.base ? { '--hero-base': image.base } : {}),
  };
  return (
    <section
      className={styles.hero}
      style={style as CSSProperties}
      data-pad={pad}
      data-shade={shade}
      data-fit={fit}
    >
      <div className={styles.paint} aria-hidden="true">
        <picture className={styles.picture}>
          {image.portrait ? <source media="(max-width: 743px)" srcSet={image.portrait} /> : null}
          <img
            src={image.src}
            alt=""
            width={image.width}
            height={image.height}
            className={styles.image}
            style={image.focal ? { objectPosition: image.focal } : undefined}
            loading={priority ? 'eager' : 'lazy'}
            fetchPriority={priority ? 'high' : 'auto'}
            decoding="async"
          />
        </picture>
        {soft ? <div className={styles.soft} /> : null}
        <div className={styles.scrim} />
        <div className={styles.mist} />
      </div>
      <div className={styles.content}>{children}</div>
    </section>
  );
}
