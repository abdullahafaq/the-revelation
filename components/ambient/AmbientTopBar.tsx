import type { FocusEvent } from 'react';
import { Icon } from '@/components/ui/Icon';
import { formatSleepRemaining } from '@/lib/reader/ambient';
import type { ReaderCopy } from '@/lib/reader/types';
import type { Ambient } from '@/lib/reader/use-ambient';
import { fill } from '@/lib/text/template';
import { AmbientClock } from './AmbientClock';
import styles from './AmbientTopBar.module.css';

interface AmbientTopBarProps {
  t: ReaderCopy['surah'];
  sleep: Ambient['sleep'];
  clock: boolean;
  hidden: boolean;
  onExit(): void;
  queued: number;
  upNextId: string;
  upNextOpen: boolean;
  onUpNext(): void;
  onFocus(event: FocusEvent<HTMLElement>): void;
  onBlur(event: FocusEvent<HTMLElement>): void;
}

/** Exit, always first in reach; across from it the sleep timer's time left, the clock and Up next. */
export function AmbientTopBar(props: AmbientTopBarProps) {
  const { t, sleep, clock, hidden, onExit, onFocus, onBlur } = props;
  const left =
    sleep.option === 'surah'
      ? t.ambientSleepSurah
      : sleep.leftMs > 0
        ? fill(t.ambientSleepRemaining, { time: formatSleepRemaining(sleep.leftMs) })
        : t.ambientSleepFinishing;
  return (
    <div className={styles.bar} data-hidden={hidden || undefined}>
      <button
        type="button"
        className={styles.button}
        onClick={onExit}
        onFocus={onFocus}
        onBlur={onBlur}
        aria-label={t.ambientExitAria}
      >
        <Icon name="close" size={16} />
        <span>{t.ambientExit}</span>
      </button>
      <div className={styles.side}>
        {sleep.running ? <span className={styles.sleep}>{left}</span> : null}
        {clock ? <AmbientClock /> : null}
        <button
          type="button"
          className={styles.button}
          aria-expanded={props.upNextOpen}
          aria-controls={props.upNextId}
          onClick={props.onUpNext}
          onFocus={onFocus}
          onBlur={onBlur}
        >
          <Icon name="queue" size={16} />
          {props.queued > 0 ? fill(t.ambientUpNextCount, { n: props.queued }) : t.ambientUpNext}
        </button>
      </div>
    </div>
  );
}
