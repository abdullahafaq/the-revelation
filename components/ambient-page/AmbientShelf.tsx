import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { AmbientPageCopy, AmbientSurah } from '@/lib/ambient/types';
import type { ReaderImage } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientShelf.module.css';
import { QueueButton } from './QueueButton';

interface AmbientShelfProps {
  id: string;
  title: string;
  surahs: readonly AmbientSurah[];
  images: readonly ReaderImage[];
  t: AmbientPageCopy;
  queued: ReadonlySet<number>;
  onPlay(surah: number): void;
  onQueue(surah: number): void;
}

/** A row of painted cards in Discover's language; on phones it scrolls sideways. */
export function AmbientShelf(props: AmbientShelfProps) {
  const { id, title, surahs, images, t, queued, onPlay, onQueue } = props;
  return (
    <section aria-labelledby={`ambient-${id}`}>
      <h2 id={`ambient-${id}`} className={styles.heading}>
        {title}
      </h2>
      <ul className={styles.row}>
        {surahs.map((surah) => {
          const image = images[surah.image];
          return (
            <li
              key={surah.number}
              className={styles.card}
              style={(image?.base ? { '--card-base': image.base } : undefined) as CSSProperties | undefined}
            >
              {image ? (
                <picture className={styles.picture}>
                  <img
                    src={image.src}
                    alt=""
                    width={image.width}
                    height={image.height}
                    className={styles.image}
                    style={image.focal ? { objectPosition: image.focal } : undefined}
                    loading="lazy"
                    decoding="async"
                  />
                </picture>
              ) : null}
              <span className={styles.corner}>
                <QueueButton
                  t={t}
                  surah={surah}
                  added={queued.has(surah.number)}
                  tone="art"
                  onQueue={onQueue}
                />
              </span>
              <div className={styles.content}>
                <h3 className={styles.title}>
                  <button
                    type="button"
                    className={styles.cover}
                    data-play={surah.number}
                    aria-label={fill(t.playAria, { surah: surah.name })}
                    onClick={() => onPlay(surah.number)}
                  >
                    {surah.name}
                  </button>
                </h3>
                <p className={styles.meaning}>{surah.meaning}</p>
                <div className={styles.foot}>
                  <span className={styles.meta}>
                    {fill(t.meta, { n: surah.versesCount })}
                    {queued.has(surah.number) ? ` · ${t.added}` : null}
                  </span>
                  <span className={styles.go}>
                    <Icon name="play" size={14} />
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
