import type { MouseEvent } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './QueueList.module.css';

interface QueueListProps {
  t: ReaderCopy['surah'];
  queue: readonly number[];
  nameOf(surah: number): string;
  onMove(surah: number, dir: 1 | -1): void;
  onRemove(surah: number): void;
}

/** Keeps the focus on the arrow just pressed, whose row has moved; without it the next press is lost. */
function keepFocus(event: MouseEvent<HTMLButtonElement>) {
  const button = event.currentTarget;
  requestAnimationFrame(() => button.focus({ preventScroll: true }));
}

/** A removed row takes its button with it: the next row's, or the one before, has the focus instead. */
function passFocus(event: MouseEvent<HTMLButtonElement>) {
  const row = event.currentTarget.closest('li');
  const near = row?.nextElementSibling ?? row?.previousElementSibling;
  near?.querySelector<HTMLElement>('button:last-of-type')?.focus({ preventScroll: true });
}

/** The queued surahs in order, in the player's Up next and in the page's own sheet. */
export function QueueList({ t, queue, nameOf, onMove, onRemove }: QueueListProps) {
  return (
    <ol className={styles.list}>
      {queue.map((surah, i) => {
        const values = { surah: nameOf(surah) };
        return (
          <li key={surah} className={styles.row}>
            <span className={styles.name}>{values.surah}</span>
            {/* aria-disabled, not disabled: the button keeps focus when its row reaches an end. */}
            <button
              type="button"
              className={styles.icon}
              aria-label={fill(t.ambientQueueUpAria, values)}
              aria-disabled={i === 0}
              onClick={(event) => {
                keepFocus(event);
                onMove(surah, -1);
              }}
            >
              <Icon name="up" size={16} />
            </button>
            <button
              type="button"
              className={styles.icon}
              aria-label={fill(t.ambientQueueDownAria, values)}
              aria-disabled={i === queue.length - 1}
              onClick={(event) => {
                keepFocus(event);
                onMove(surah, 1);
              }}
            >
              <Icon name="down" size={16} />
            </button>
            <button
              type="button"
              className={styles.icon}
              aria-label={fill(t.ambientQueueRemoveAria, values)}
              onClick={(event) => {
                passFocus(event);
                onRemove(surah);
              }}
            >
              <Icon name="close" size={15} />
            </button>
          </li>
        );
      })}
    </ol>
  );
}
