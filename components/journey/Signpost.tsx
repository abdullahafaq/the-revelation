import type { CSSProperties } from 'react';
import type { Sign } from '@/lib/journey/layout-types';
import styles from './Signpost.module.css';

// The board's signpost geometry: a post 42 high, a board 37 high hung 77 above the road, tilted 2°.
const NAIL_INSET = 4.5;
const GRAIN_INSET = 4;
const GRAIN_INSET_FAR = 8;

/**
 * A wooden signpost at a chapter's start (or the road's end), drawn from the board's jsignw. Its
 * index (`data-sign`) lets the page fade it at the view's edges through `--edge`.
 */
export function Signpost({ sign, index }: { sign: Sign; index: number }) {
  const bw = sign.width;
  const bx = sign.center ? 2.2 - bw / 2 : -8;
  const mid = bx + bw / 2;
  const grain = `M${bx + GRAIN_INSET} -72 L${bx + bw - GRAIN_INSET_FAR} -72.3 M${bx + GRAIN_INSET_FAR} -44.6 L${bx + bw - GRAIN_INSET} -44.4`;
  const place: CSSProperties = { left: sign.x, top: sign.y };
  return (
    <div className={styles.sign} style={place} data-sign={index} aria-hidden="true">
      <svg width="1" height="1" className={styles.svg} aria-hidden="true" focusable="false">
        <ellipse cx="2" cy="0" rx="9" ry="2.6" className={styles.shadow} />
        <rect x="0" y="-42" width="4.5" height="42" rx="1.4" className={styles.post} />
        <g transform="rotate(-2 2 -58)">
          <rect x={bx} y="-77" width={bw} height="37" rx="4.5" className={styles.board} />
          <path d={grain} className={styles.grain} />
          <circle cx={bx + NAIL_INSET} cy="-58.5" r="1.3" className={styles.nail} />
          <circle cx={bx + bw - NAIL_INSET} cy="-58.5" r="1.3" className={styles.nail} />
        </g>
      </svg>
      <span className={styles.text} style={{ left: mid + 0.4 }}>
        {sign.arabic ? (
          <span lang="ar" dir="rtl" className={`${styles.name} ${styles.arabic}`}>
            {sign.name}
          </span>
        ) : (
          <span className={styles.name}>{sign.name}</span>
        )}
        <span className={styles.year}>{sign.year}</span>
      </span>
    </div>
  );
}
