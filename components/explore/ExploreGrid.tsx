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

/**
 * The painted ways in on /explore, in /welcome's card language: each painting melts into a navy
 * glass card from the top, with the title, a line on what's inside and a quiet gold foot.
 */
export function ExploreGrid({ cards, gridAria }: ExploreGridProps) {
  return (
    <div className={styles.body}>
      <ul className={styles.grid} aria-label={gridAria}>
        {cards.map((card, index) => {
          const { imageEntry } = card;
          const style = {
            '--i': index,
            ...(imageEntry.base ? { '--card-base': imageEntry.base } : {}),
          } as CSSProperties;
          return (
            <li
              key={card.id}
              className={styles.item}
              data-wide={card.id === 'recite' || undefined}
              style={style}
            >
              <Link href={card.href} className={styles.card}>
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
                <span className={styles.content}>
                  <h2 className={styles.title}>{card.title}</h2>
                  <span className={styles.description}>{card.description}</span>
                  <span className={styles.foot}>
                    <span className={styles.meta}>{card.meta}</span>
                    <Icon name="arrow" size={16} className={styles.arrow} />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
