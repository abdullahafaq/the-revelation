'use client';

import { useMemo, useState } from 'react';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { BROWSE_FILTERS, type BrowseFilter, browseSurahs } from '@/lib/ambient/browse';
import type { AmbientPageCopy, AmbientSurah } from '@/lib/ambient/types';
import type { PlayOrder } from '@/lib/ambient/up-next';
import type { ReaderImage } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import { AmbientRow } from './AmbientRow';
import styles from './AmbientSurahs.module.css';

interface AmbientSurahsProps {
  surahs: readonly AmbientSurah[];
  images: readonly ReaderImage[];
  t: AmbientPageCopy;
  queued: ReadonlySet<number>;
  onPlay(surah: number): void;
  onQueue(surah: number): void;
}

/** All 114 surahs with search, order and one filter at a time. */
export function AmbientSurahs({ surahs, images, t, queued, onPlay, onQueue }: AmbientSurahsProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<BrowseFilter>('all');
  const [order, setOrder] = useState<PlayOrder>('mushaf');
  const shown = useMemo(() => browseSurahs(surahs, { query, filter, order }), [surahs, query, filter, order]);
  const labels: Record<BrowseFilter, string> = {
    all: t.filterAll,
    short: t.filterShort,
    makkah: t.filterMakkah,
    madinah: t.filterMadinah,
  };
  return (
    <section aria-labelledby="ambient-all">
      <h2 id="ambient-all" className={styles.heading}>
        {t.allHeading}
      </h2>
      <div className={styles.tools}>
        <label className={styles.search}>
          <Icon name="search" size={18} className={styles.searchIcon} />
          <input
            type="search"
            className={styles.input}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchAria}
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
          />
        </label>
        <SegmentedControl
          label={t.orderAria}
          size="toolbar"
          fill
          value={order}
          onChange={(value) => setOrder(value === 'revelation' ? 'revelation' : 'mushaf')}
          options={[
            { value: 'mushaf', label: t.orderMushaf },
            { value: 'revelation', label: t.orderRevelation },
          ]}
        />
      </div>
      <div className={styles.filters}>
        <fieldset className={styles.chips}>
          <legend className="visually-hidden">{t.filtersAria}</legend>
          {BROWSE_FILTERS.map((option) => (
            <Chip
              key={option}
              variant="filter"
              selected={filter === option}
              onClick={() => setFilter(option)}
            >
              {labels[option]}
            </Chip>
          ))}
        </fieldset>
        <p role="status" className={styles.count}>
          {shown.length === 1 ? t.countOne : fill(t.count, { n: shown.length })}
        </p>
      </div>
      {shown.length > 0 ? (
        <ul className={styles.list}>
          {shown.map((surah) => (
            <AmbientRow
              key={surah.number}
              surah={surah}
              image={images[surah.image]}
              t={t}
              added={queued.has(surah.number)}
              onPlay={onPlay}
              onQueue={onQueue}
            />
          ))}
        </ul>
      ) : (
        <div className={styles.empty}>
          <p className={styles.emptyText}>{t.noMatch}</p>
          <button
            type="button"
            className={styles.clear}
            onClick={() => {
              setQuery('');
              setFilter('all');
            }}
          >
            {t.clear}
          </button>
        </div>
      )}
    </section>
  );
}
