import Link from 'next/link';
import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { ExploreRow } from '@/lib/content/explore';
import type { ExploreCard, ImageEntry } from '@/lib/content/schemas';
import styles from './ExploreGrid.module.css';

interface ResolvedExploreCard extends ExploreCard {
  imageEntry: ImageEntry;
}

export interface ResolvedExploreRow extends Omit<ExploreRow, 'cards'> {
  cards: readonly ResolvedExploreCard[];
}

/**
 * Discover's labelled rows of painted cards, in /welcome's card language: each painting melts into a
 * navy glass card from the top, with the title, a line on what's inside and a quiet gold foot.
 */
export function ExploreGrid({ rows }: { rows: readonly ResolvedExploreRow[] }) {
  const order = rows.flatMap((row) => row.cards.map((card) => card.id));
  return (
    <div className={styles.body}>
      {rows.map((row) => (
        <section key={row.id} aria-labelledby={`discover-${row.id}`}>
          <div className={styles.head}>
            <h2 id={`discover-${row.id}`} className={styles.heading}>
              {row.title}
            </h2>
            <p className={styles.lead}>{row.lead}</p>
          </div>
          <ul className={styles.row}>
            {row.cards.map((card) => {
              const { imageEntry } = card;
              const style = {
                '--i': order.indexOf(card.id),
                ...(imageEntry.base ? { '--card-base': imageEntry.base } : {}),
              } as CSSProperties;
              return (
                <li key={card.id} className={styles.item} style={style}>
                  <Link href={card.href} className={styles.card}>
                    <picture className={styles.picture}>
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
                      <h3 className={styles.title}>{card.title}</h3>
                      <span className={styles.description}>{card.description}</span>
                      <span className={styles.foot}>
                        <span className={styles.meta}>{card.meta}</span>
                        <span className={styles.go}>
                          <Icon name="arrow" size={16} className={styles.arrow} />
                        </span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
