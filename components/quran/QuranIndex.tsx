'use client';

import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { QuranIndexCopy, QuranIndexData, QuranOrder } from '@/lib/quran/index-types';
import { buildIndexView, type IndexFilters } from '@/lib/quran/index-view';
import { seasonFor } from '@/lib/season/hijri';
import { fill } from '@/lib/text/template';
import { ChapterHeading } from './ChapterHeading';
import { FilterScroller } from './FilterScroller';
import { IndexToolbar } from './IndexToolbar';
import { JuzTile } from './JuzTile';
import styles from './QuranIndex.module.css';
import { SurahTile } from './SurahTile';

interface QuranIndexProps {
  data: QuranIndexData;
  t: QuranIndexCopy;
  ordersHref: string;
}

type FilterKey = keyof IndexFilters;
type FilterChip = {
  [K in FilterKey]: { key: K; value: NonNullable<IndexFilters[K]>; label: string };
}[FilterKey];
const ORDER_PARAM = 'order';
const RAMADAN_PARAM = 'ramadan';
const RAMADAN_PREVIEW = 'preview';
const ORDERS: readonly QuranOrder[] = ['mushaf', 'juz', 'revelation'];

function orderFrom(value: string | null): QuranOrder | null {
  return ORDERS.find((order) => order === value) ?? null;
}

/**
 * The index's client island. The page is cached for days, so everything about the reader (read
 * ticks, Continue, Ramadan from today's Hijri date) is worked out here, after hydration.
 */
export function QuranIndex({ data, t, ordersHref }: QuranIndexProps) {
  const store = useProgress();
  const [order, setOrder] = useState<QuranOrder>('mushaf');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<IndexFilters>({});
  const [read, setRead] = useState<Record<number, string> | null>(null);
  const [last, setLast] = useState<{ surah: number; ayah: number } | null>(null);
  const [ramadanNight, setRamadanNight] = useState<number | null>(null);
  const [urlRead, setUrlRead] = useState(false);

  // Before the first paint after hydration, so `?order=juz` never shows Mushaf sliding to Juz.
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = orderFrom(params.get(ORDER_PARAM));
    if (fromUrl) setOrder(fromUrl);
    const season = seasonFor(new Date(), { previewRamadan: params.get(RAMADAN_PARAM) === RAMADAN_PREVIEW });
    setRamadanNight(season.ramadan ? season.night : null);
    setUrlRead(true);
  }, []);

  useEffect(() => {
    let live = true;
    // A failing Quran ID read only hides Continue; read surahs are on this device.
    void Promise.all([store.getReadSurahs(), store.getLastSession().catch(() => null)]).then(
      ([readSurahs, session]) => {
        if (!live) return;
        setRead(readSurahs);
        setLast(session ? { surah: session.surah, ayah: session.ayah } : null);
      },
    );
    return () => {
      live = false;
    };
  }, [store]);

  // The order lives in the URL, so Back from a surah returns to the same view.
  const pickOrder = (next: QuranOrder) => {
    setOrder(next);
    const url = new URL(window.location.href);
    if (next === 'mushaf') url.searchParams.delete(ORDER_PARAM);
    else url.searchParams.set(ORDER_PARAM, next);
    window.history.replaceState(window.history.state, '', url);
  };

  const view = useMemo(
    () => buildIndexView({ data, order, query, filters, read, last, ramadanNight }),
    [data, order, query, filters, read, last, ramadanNight],
  );

  // Picking the chip that is already on turns its filter off, as in the board.
  const toggle = (chip: FilterChip) =>
    setFilters((current) => {
      const next = { ...current };
      if (current[chip.key] === chip.value) delete next[chip.key];
      else Object.assign(next, { [chip.key]: chip.value });
      return next;
    });
  const clear = () => {
    setQuery('');
    setFilters({});
  };

  // Each card's place in the whole list, for the staggered entrance across groups.
  const starts = useMemo(() => {
    if (view.kind !== 'surahs') return [];
    let total = 0;
    return view.groups.map((group) => {
      const start = total;
      total += group.surahs.length;
      return start;
    });
  }, [view]);

  const q = t.quran;
  const chips: FilterChip[] = [
    { key: 'era', value: 'makkah', label: q.filterMakkan },
    { key: 'era', value: 'madinah', label: q.filterMadani },
    { key: 'length', value: 'short', label: q.filterShort },
    { key: 'length', value: 'long', label: q.filterLong },
    ...(view.showStatusFilters
      ? [
          { key: 'status', value: 'read', label: q.filterRead } as const,
          { key: 'status', value: 'unread', label: q.filterUnread } as const,
        ]
      : []),
  ];
  const countText =
    view.kind === 'juz'
      ? view.tonight !== null
        ? fill(q.countTonightJuz, { n: view.tonight })
        : q.countJuz
      : view.total === 1
        ? q.countSurahOne
        : fill(q.countSurahs, { n: view.total });
  // Phones hide the plain total, which the hero already says; search and filters don't change the juz list.
  const plainTotal =
    view.kind === 'juz' ? view.tonight === null : query.trim() === '' && Object.keys(filters).length === 0;

  return (
    <div className={`${styles.body} ${surahNameFont.variable}`}>
      {/* Remounted once the URL is read, so the order pill starts where it belongs instead of sliding. */}
      <IndexToolbar
        key={urlRead ? 'url' : 'ssr'}
        order={order}
        onOrder={pickOrder}
        query={query}
        onQuery={setQuery}
        t={q}
      />

      <div className={styles.filterRow}>
        {view.kind === 'surahs' ? (
          <FilterScroller label={q.filtersAria}>
            {chips.map((chip) => (
              <Chip
                key={`${chip.key}-${chip.value}`}
                variant="filter"
                selected={filters[chip.key] === chip.value}
                onClick={() => toggle(chip)}
              >
                {chip.label}
              </Chip>
            ))}
          </FilterScroller>
        ) : null}
        <p role="status" className={styles.count} data-plain={plainTotal || undefined}>
          {countText}
        </p>
      </div>

      {order === 'revelation' ? (
        <p className={styles.note}>
          {q.revelationOrderNote}{' '}
          <Button variant="link" href={ordersHref} className={styles.noteLink}>
            {q.whyTwoOrdersLink} <span aria-hidden="true">→</span>
          </Button>
        </p>
      ) : null}

      {view.kind === 'juz' ? (
        <div key="juz" className={[styles.view, styles.juzGrid].join(' ')}>
          {view.cards.map((card) => (
            <JuzTile key={card.number} card={card} t={q} />
          ))}
        </div>
      ) : view.total === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>{t.empty.quranNoMatchTitle}</p>
          <Button variant="glass" onClick={clear}>
            {t.empty.quranNoMatchAction}
          </Button>
        </div>
      ) : (
        <div key={order} className={[styles.view, order === 'revelation' ? styles.groups : ''].join(' ')}>
          {view.groups.map((group, g) => (
            <section
              key={`${group.chapter?.id ?? 'none'}-${group.surahs[0]?.number ?? g}`}
              aria-label={
                group.chapter
                  ? fill(q.chapterTitle, { years: group.chapter.years, title: group.chapter.title })
                  : q.surahsGroupAria
              }
              className={styles.group}
              data-banner={group.chapter ? true : undefined}
              data-headless={group.chapter ? undefined : true}
            >
              {group.chapter ? (
                <ChapterHeading chapter={group.chapter} count={group.count} hijrah={group.divider} t={q} />
              ) : null}
              <div className={styles.grid}>
                {group.surahs.map((card, i) => (
                  <SurahTile key={card.number} card={card} index={(starts[g] ?? 0) + i} t={q} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
