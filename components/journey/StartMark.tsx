import type { StartMark as Mark } from '@/lib/journey/layout-types';
import styles from './StartMark.module.css';

// A small cousin of the signposts: a 40 × 22 board on a 22 px post, tilted the same 2°.
const BOARD_W = 40;
const BOARD_H = 22;
const POST_H = 22;

/**
 * The plate where the road down the page starts, under the chapter chip: the first chapter's year
 * (610) on a small board in the signposts' wood. `x`, `y` is the board's centre.
 */
export function StartMark({ mark }: { mark: Mark }) {
  const top = -BOARD_H / 2;
  return (
    <div className={styles.mark} style={{ left: mark.x, top: mark.y }} aria-hidden="true">
      <svg width="1" height="1" className={styles.svg} aria-hidden="true" focusable="false">
        <ellipse cx="0" cy={-top + POST_H} rx="7" ry="2" className={styles.shadow} />
        <rect x="-1.75" y={-top - 2} width="3.5" height={POST_H + 2} rx="1.2" className={styles.post} />
        <g transform="rotate(-2)">
          <rect x={-BOARD_W / 2} y={top} width={BOARD_W} height={BOARD_H} rx="3.5" className={styles.board} />
          <circle cx={-BOARD_W / 2 + 3.5} cy="0" r="1" className={styles.nail} />
          <circle cx={BOARD_W / 2 - 3.5} cy="0" r="1" className={styles.nail} />
        </g>
      </svg>
      <span className={styles.year}>{mark.year}</span>
    </div>
  );
}
