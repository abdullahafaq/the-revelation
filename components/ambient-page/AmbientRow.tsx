import { memo } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { AmbientPageCopy, AmbientSurah } from '@/lib/ambient/types';
import type { ReaderImage } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientRow.module.css';
import { QueueButton } from './QueueButton';

interface AmbientRowProps {
  surah: AmbientSurah;
  image: ReaderImage | undefined;
  t: AmbientPageCopy;
  added: boolean;
  onPlay(surah: number): void;
  onQueue(surah: number): void;
}

/** One surah in the full list: its painting, its names, and + for Up next. The rest of it plays. */
export const AmbientRow = memo(function AmbientRow(props: AmbientRowProps) {
  const { surah, image, t, added, onPlay, onQueue } = props;
  return (
    <li className={styles.row}>
      <span className={styles.thumb} style={image?.base ? { backgroundColor: image.base } : undefined}>
        {image ? (
          <picture>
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
        <span className={styles.glyph}>
          <Icon name="play" size={13} />
        </span>
      </span>
      <span className={styles.words}>
        <span className={styles.title}>
          <span className={styles.number}>{surah.number}</span>
          <button
            type="button"
            className={styles.cover}
            data-play={surah.number}
            aria-label={fill(t.playAria, { surah: surah.name })}
            onClick={() => onPlay(surah.number)}
          >
            {surah.name}
          </button>
        </span>
        <span className={styles.meta}>
          {fill(t.rowMeta, { meaning: surah.meaning, n: surah.versesCount })}
          {added ? <span className={styles.added}> · {t.added}</span> : null}
        </span>
      </span>
      <span lang="ar" dir="rtl" className={styles.arabic}>
        {surah.nameArabic}
      </span>
      <QueueButton t={t} surah={surah} added={added} tone="page" onQueue={onQueue} />
    </li>
  );
});
