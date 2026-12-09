'use client';

import { useEffect, useState } from 'react';
import type { RoadLayout } from '@/lib/journey/layout-types';
import { cssUrl } from '@/lib/ui/css-url';
import styles from './RoadSvg.module.css';

const GRAIN_TILE = 128;
// The lit fill's gradient runs this far back from where the light stops (jr-litfill).
const LIT_RUN = 2600;
// The clip rectangle starts this far outside the track, so the road's soft edges stay lit.
const CLIP_PAD = 60;
const MASK_PAD = 600;
const LANTERN_R = 190;
// The start's fade eases in, as the desktop road's left end does (--journey-road-mask): a sand road
// on a night sky reads as a hard edge at even a third of its strength.
const START_EASE = [
  ['0%', 0],
  ['35%', 0.12],
  ['65%', 0.42],
  ['100%', 1],
] as const;
const LANTERN_CORE_R = 70;

interface RoadSvgProps {
  layout: RoadLayout;
  /**
   * The light flows to the current stop: false until the reader has arrived. Turning it on grows
   * the lit fill along the road (1200 ms) and fades the lantern in (700 ms after 900 ms), unless motion is reduced.
   */
  lit: boolean;
}

/** The painted road (the board's jRoad): shadows, edge, sand, the lit fill, grain, track and stones. */
export function RoadSvg({ layout, lit }: RoadSvgProps) {
  const { road, trackW, trackH, endFade } = layout;
  const [grain, setGrain] = useState<string | null>(null);

  // The grain tile is drawn in a token (D-041), so it's read from CSS rather than kept here.
  useEffect(() => {
    setGrain(cssUrl(getComputedStyle(document.documentElement).getPropertyValue('--journey-road-grain')));
  }, []);

  const cur = layout.stops[layout.currentIndex];
  // The light runs along the road's axis: rightwards on desktop, down the page on mobile.
  const down = !layout.desk;
  const litAt = down ? (cur?.y ?? layout.endSign[1]) : (cur?.x ?? layout.endSign[0]);
  const reach = lit ? litAt + CLIP_PAD : 0;
  const lantern = lit && cur ? styles.on : styles.off;
  const [[fx1, fy1], [fx2, fy2]] = endFade;
  const maskBox = { x: -MASK_PAD, y: -MASK_PAD, width: trackW + 2 * MASK_PAD, height: trackH + 2 * MASK_PAD };
  const start = layout.startFade;

  return (
    <svg
      width={trackW}
      height={trackH}
      viewBox={`0 0 ${trackW} ${trackH}`}
      className={styles.svg}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {grain ? (
          <pattern id="jr-grain" patternUnits="userSpaceOnUse" width={GRAIN_TILE} height={GRAIN_TILE}>
            <image href={grain} x="0" y="0" width={GRAIN_TILE} height={GRAIN_TILE} />
          </pattern>
        ) : null}
        <linearGradient id="jr-sign" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" className={styles.signTop} />
          <stop offset="100%" className={styles.signBottom} />
        </linearGradient>
        <linearGradient
          id="jr-litfill"
          gradientUnits="userSpaceOnUse"
          x1={down ? 0 : litAt - LIT_RUN}
          y1={down ? litAt - LIT_RUN : 0}
          x2={down ? 0 : litAt}
          y2={down ? litAt : 0}
        >
          <stop offset="0%" className={styles.litStart} />
          <stop offset="70%" className={styles.litMid} />
          <stop offset="100%" className={styles.litEnd} />
        </linearGradient>
        <radialGradient id="jr-lantern" cx="50%" cy="50%" r="50%">
          <stop offset="0%" className={styles.lanternCore} />
          <stop offset="45%" className={styles.lanternWarm} />
          <stop offset="100%" className={styles.lanternOut} />
        </radialGradient>
        <linearGradient id="jr-endg" gradientUnits="userSpaceOnUse" x1={fx1} y1={fy1} x2={fx2} y2={fy2}>
          <stop offset="0%" className={styles.maskOn} />
          <stop offset="100%" className={styles.maskOff} />
        </linearGradient>
        <mask id="jr-endm" maskUnits="userSpaceOnUse" {...maskBox}>
          <rect {...maskBox} fill="url(#jr-endg)" />
        </mask>
        {start ? (
          <>
            <linearGradient
              id="jr-startg"
              gradientUnits="userSpaceOnUse"
              x1={start[0][0]}
              y1={start[0][1]}
              x2={start[1][0]}
              y2={start[1][1]}
            >
              {START_EASE.map(([offset, opacity]) => (
                <stop key={offset} offset={offset} className={styles.maskOn} stopOpacity={opacity} />
              ))}
            </linearGradient>
            <mask id="jr-startm" maskUnits="userSpaceOnUse" {...maskBox}>
              <rect {...maskBox} fill="url(#jr-startg)" />
            </mask>
          </>
        ) : null}
        <clipPath id="jr-litclip">
          <rect
            x={-CLIP_PAD}
            y={-CLIP_PAD}
            className={down ? styles.flowDown : styles.flow}
            style={
              down
                ? { width: trackW + 2 * CLIP_PAD, height: reach }
                : { width: reach, height: trackH + 2 * CLIP_PAD }
            }
          />
        </clipPath>
      </defs>
      {layout.pools.map((p) => (
        <circle
          key={`${p.x}-${p.y}`}
          cx={p.x}
          cy={p.y}
          r={p.radius}
          className={styles.lantern}
          style={{ opacity: lit ? p.opacity : 0 }}
        />
      ))}
      {cur ? <circle cx={cur.x} cy={cur.y} r={LANTERN_R} className={`${styles.lantern} ${lantern}`} /> : null}
      <g mask={start ? 'url(#jr-startm)' : undefined}>
        <g mask="url(#jr-endm)">
          <path d={road.shadow2} className={styles.shadowFar} />
          <path d={road.shadow1} className={styles.shadowNear} />
          <path d={road.edge} className={styles.edge} />
          <path d={road.sand} className={styles.sand} />
          <path d={road.sand} className={styles.lit} clipPath="url(#jr-litclip)" />
          {grain ? <path d={road.sand} className={styles.grain} /> : null}
          {cur ? (
            <circle cx={cur.x} cy={cur.y} r={LANTERN_CORE_R} className={`${styles.lantern} ${lantern}`} />
          ) : null}
          <path d={road.track} className={styles.track} />
          <path d={layout.stones} className={styles.stones} />
        </g>
      </g>
    </svg>
  );
}
