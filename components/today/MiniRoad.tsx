'use client';

import { type CSSProperties, useId, useLayoutEffect, useRef, useState } from 'react';
import type { JourneyStop } from '@/lib/today/journey';
import type { TodayImage } from '@/lib/today/types';
import { todayRoad } from '@/lib/ui/road';
import styles from './MiniRoad.module.css';

interface MiniRoadProps {
  stops: readonly JourneyStop[];
  image: TodayImage;
  dense: boolean;
}

const HEIGHT = 92;

/** The Journey card's little road over a painting (board `tdRoad`); decorative, the text says where you are. */
export function MiniRoad({ stops, image, dense }: MiniRoadProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const ids = useId();

  // The road is drawn for the box's real width, so its stops stay round at any size.
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry?.contentRect.width ?? 0)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const current = Math.max(
    0,
    stops.findIndex((s) => s.current),
  );
  const road = width > 0 ? todayRoad(width, HEIGHT, stops.length, current) : null;
  const shadow = `${ids}-shadow`;
  const feather = `${ids}-feather`;
  const glow = `${ids}-glow`;

  return (
    <div ref={ref} className={styles.box} aria-hidden="true">
      <img src={image.src} alt="" className={styles.image} loading="lazy" decoding="async" />
      <span className={styles.shade} />
      {road ? (
        <>
          <svg
            aria-hidden="true"
            width={width}
            height={HEIGHT}
            viewBox={`0 0 ${width} ${HEIGHT}`}
            className={styles.svg}
          >
            <defs>
              <filter id={shadow} x="-10%" y="-60%" width="120%" height="220%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
              <filter id={feather} x="-10%" y="-60%" width="120%" height="220%">
                <feGaussianBlur stdDeviation="1.4" />
              </filter>
              <filter id={glow} x="-10%" y="-80%" width="120%" height="260%">
                <feGaussianBlur stdDeviation="2.2" />
              </filter>
            </defs>
            <path d={road.d} className={styles.shadowPath} filter={`url(#${shadow})`} />
            <path d={road.d} className={styles.bed} filter={`url(#${feather})`} />
            <path
              d={road.d}
              className={styles.gold}
              filter={`url(#${glow})`}
              strokeDasharray={`${road.gold.toFixed(1)} 4000`}
            />
          </svg>
          {road.stops.map(([x, y], i) => {
            const stop = stops[i];
            const className = [
              styles.stop,
              dense ? styles.dense : '',
              stop?.current ? styles.current : stop?.done ? styles.done : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <span
                key={`${x.toFixed(1)}:${y.toFixed(1)}`}
                className={className}
                style={{ left: `${x.toFixed(1)}px`, top: `${y.toFixed(1)}px` } as CSSProperties}
              >
                {stop?.current ? <span className={styles.glow} /> : null}
                <span className={styles.dot} />
              </span>
            );
          })}
        </>
      ) : null}
    </div>
  );
}
