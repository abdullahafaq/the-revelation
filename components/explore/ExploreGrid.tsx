import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { ExploreCard, ImageEntry } from '@/lib/content/schemas';
import styles from './ExploreGrid.module.css';

export interface ResolvedExploreCard extends ExploreCard {
  imageEntry: ImageEntry;
}

interface ExploreGridProps {
  cards: readonly ResolvedExploreCard[];
  gridAria: string;
}

/** Two-column grid of painted section cards on /explore. */
export function ExploreGrid({ cards, gridAria }: ExploreGridProps) {
  return (
    <div className={styles.body}>
      <ul className={styles.grid} aria-label={gridAria}>
        {cards.map((card) => {
          const { imageEntry } = card;
          const style = imageEntry.base ? ({ '--card-base': imageEntry.base } as CSSProperties) : undefined;
          return (
            <li key={card.id} className={styles.item}>
              <Link href={card.href} className={styles.card} style={style}>
                <picture className={styles.picture}>
                  {imageEntry.portrait ? (
                    <source media="(max-width: 743px)" srcSet={imageEntry.portrait} />
                  ) : null}
                  <img
                    src={imageEntry.src}
                    alt=""
                    width={imageEntry.width}
                    height={imageEntry.height}
                    className={styles.image}
                    style={imageEntry.focal ? { objectPosition: imageEntry.focal } : undefined}
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
                <div className={styles.scrim} aria-hidden="true" />
                <div className={styles.content}>
                  <div className={styles.titleRow}>
                    <h2 className={styles.title}>{card.title}</h2>
                    <span className={styles.arrow} aria-hidden="true">
                      <Icon name="arrow" size={18} />
                    </span>
                  </div>
                  <p className={styles.description}>{card.description}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
