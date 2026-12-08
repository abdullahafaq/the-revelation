'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { QuranIndexCopy, QuranOrder } from '@/lib/quran/index-types';
import styles from './IndexToolbar.module.css';

interface IndexToolbarProps {
  order: QuranOrder;
  onOrder: (order: QuranOrder) => void;
  query: string;
  onQuery: (query: string) => void;
  t: QuranIndexCopy['quran'];
}

const ORDERS: readonly QuranOrder[] = ['mushaf', 'juz', 'revelation'];

function isOrder(value: string): value is QuranOrder {
  return (ORDERS as readonly string[]).includes(value);
}

/** The sticky glass bar: Mushaf / Juz / Revelation order and the search field (QuranIndex board). */
export function IndexToolbar({ order, onOrder, query, onQuery, t }: IndexToolbarProps) {
  const sentinel = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  // The ivory band behind the bar fades in only once the bar has stuck under the nav.
  useEffect(() => {
    const mark = sentinel.current;
    const sticky = bar.current;
    if (!mark || !sticky) return;
    const top = Number.parseFloat(getComputedStyle(sticky).top) || 0;
    const observer = new IntersectionObserver(([entry]) => setStuck(entry ? !entry.isIntersecting : false), {
      rootMargin: `-${Math.ceil(top) + 1}px 0px 0px 0px`,
    });
    observer.observe(mark);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={sentinel} className={styles.sentinel} aria-hidden="true" />
      <div ref={bar} className={styles.sticky} data-stuck={stuck || undefined}>
        <div className={styles.band} aria-hidden="true" />
        <div className={styles.glass}>
          <SegmentedControl
            label={t.orderAria}
            size="toolbar"
            fill
            value={order}
            onChange={(value) => {
              if (isOrder(value)) onOrder(value);
            }}
            options={[
              { value: 'mushaf', label: t.tabMushaf },
              { value: 'juz', label: t.tabJuz },
              { value: 'revelation', label: t.tabRevelationOrder, shortLabel: t.tabRevelationOrderShort },
            ]}
          />
          <label className={styles.search}>
            <Icon name="search" size={18} className={styles.searchIcon} />
            <input
              type="search"
              value={query}
              onChange={(event) => onQuery(event.target.value)}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchAria}
              className={styles.input}
              enterKeyHint="search"
              autoComplete="off"
              spellCheck={false}
            />
          </label>
        </div>
      </div>
    </>
  );
}
