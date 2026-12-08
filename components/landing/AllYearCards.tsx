'use client';

import { type CSSProperties, useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useReducedMotion } from '@/lib/ui/motion';
import { pathData, pointsAlong, ramadanRoad } from '@/lib/ui/road';
import { useInViewOnce } from '@/lib/ui/useInViewOnce';
import styles from './AllYearCards.module.css';
import reveal from './Reveal.module.css';

interface AllYearCardsProps {
  everyDay: {
    title: string;
    text: string;
    weekdays: string[];
    surahArabic: string | null;
    surahLine: string;
    surahMeta: string;
  };
  ramadan: { title: string; text: string; nights: number; tonight: number };
}

/** Three read days, then today; the road lights up to tonight (Landing board §4). */
const READ_DAYS = 3;
const STEP_MS = 160;
const ROAD_H = 200;
const ROADS = [
  { width: 520, className: 'wide' },
  { width: 320, className: 'narrow' },
] as const;

/** Steps up every 160 ms once in view: the week fills first (to today), the road lights to tonight. */
function useLightUp(start: boolean, instant: boolean, tonight: number) {
  const steps = Math.max(tonight, (READ_DAYS + 1) * 3) + 1;
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!start) return;
    if (instant) {
      setN(steps);
      return;
    }
    const id = window.setInterval(() => setN((value) => Math.min(steps, value + 1)), STEP_MS);
    return () => window.clearInterval(id);
  }, [start, instant, steps]);
  return { days: Math.min(READ_DAYS + 1, Math.floor(n / 3)), lit: Math.min(tonight, n) };
}

export function AllYearCards({ everyDay, ramadan }: AllYearCardsProps) {
  const { ref, seen } = useInViewOnce<HTMLDivElement>();
  const reduced = useReducedMotion();
  const { days, lit } = useLightUp(seen, reduced, ramadan.tonight);

  return (
    <div ref={ref} className={styles.grid}>
      <article
        className={[styles.card, styles.day, reveal.reveal].join(' ')}
        style={{ '--i': 0 } as CSSProperties}
      >
        <div className={styles.dayVisual} aria-hidden="true">
          <div className={styles.week}>
            {everyDay.weekdays.map((label, j) => (
              <span
                // Weekday letters repeat (T, S), so their position is the key.
                // biome-ignore lint/suspicious/noArrayIndexKey: see above.
                key={j}
                className={styles.weekday}
              >
                {label}
                <span
                  className={styles.dayDot}
                  data-state={
                    j < days && j < READ_DAYS
                      ? 'read'
                      : j === READ_DAYS && days > READ_DAYS
                        ? 'today'
                        : undefined
                  }
                />
              </span>
            ))}
          </div>
          <div className={styles.todayRow}>
            {everyDay.surahArabic ? (
              <span lang="ar" dir="rtl" className={styles.surahArabic}>
                {everyDay.surahArabic}
              </span>
            ) : null}
            <span className={styles.todayText}>
              <span className={styles.todayLine}>{everyDay.surahLine}</span>
              <span className={styles.todayMeta}>{everyDay.surahMeta}</span>
            </span>
            <span className={styles.todayPlay}>
              <Icon name="play" size={12} />
            </span>
          </div>
        </div>
        <div className={styles.cardText}>
          <h3 className={styles.cardTitle}>{everyDay.title}</h3>
          <p className={styles.cardBody}>{everyDay.text}</p>
        </div>
      </article>

      <article
        className={[styles.card, styles.night, reveal.reveal].join(' ')}
        style={{ '--i': 1 } as CSSProperties}
      >
        <div className={styles.nightVisual} aria-hidden="true">
          {ROADS.map((road) => {
            const path = ramadanRoad(road.width);
            const stops = pointsAlong(path, ramadan.nights);
            const d = pathData(path);
            const tonight = stops[ramadan.tonight - 1];
            const gold = lit > 0 ? (0.03 + (0.94 * (lit - 1)) / (ramadan.nights - 1)) * 100 : 0;
            return (
              <svg
                key={road.className}
                className={[styles.road, styles[road.className]].join(' ')}
                viewBox={`0 0 ${road.width} ${ROAD_H}`}
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
              >
                <defs>
                  <filter id={`road-feather-${road.className}`} x="-10%" y="-30%" width="120%" height="160%">
                    <feGaussianBlur stdDeviation="2.2" />
                  </filter>
                  <filter id={`road-glow-${road.className}`} x="-30%" y="-80%" width="160%" height="260%">
                    <feGaussianBlur stdDeviation="3.5" />
                  </filter>
                </defs>
                <path d={d} className={styles.roadShadow} filter={`url(#road-feather-${road.className})`} />
                <path d={d} className={styles.roadSand} filter={`url(#road-feather-${road.className})`} />
                <path
                  d={d}
                  pathLength={100}
                  className={styles.roadGold}
                  filter={`url(#road-glow-${road.className})`}
                  style={{ strokeDasharray: `${gold.toFixed(1)} 100` }}
                />
                {stops.map(([x, y], j) => {
                  const isTonight = j === ramadan.tonight - 1;
                  const isLit = j < lit - 1 || (isTonight && lit >= ramadan.tonight);
                  return (
                    <circle
                      // biome-ignore lint/suspicious/noArrayIndexKey: one stop per night, in order.
                      key={j}
                      cx={x.toFixed(1)}
                      cy={y.toFixed(1)}
                      r={isTonight ? 7.5 : 4.6}
                      className={styles.stop}
                      data-state={isTonight && isLit ? 'tonight' : isLit ? 'lit' : undefined}
                      data-tonight={isTonight || undefined}
                    />
                  );
                })}
                {tonight ? (
                  <circle
                    cx={tonight[0].toFixed(1)}
                    cy={tonight[1].toFixed(1)}
                    r={15}
                    className={styles.halo}
                    filter={`url(#road-glow-${road.className})`}
                  />
                ) : null}
              </svg>
            );
          })}
        </div>
        <div className={styles.cardText}>
          <h3 className={styles.cardTitle}>{ramadan.title}</h3>
          <p className={styles.cardBody}>{ramadan.text}</p>
        </div>
      </article>
    </div>
  );
}
