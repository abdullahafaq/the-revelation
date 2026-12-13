import { Icon } from '@/components/ui/Icon';
import { lengthLabel } from '@/lib/ambient/length-label';
import type { AmbientPageCopy } from '@/lib/ambient/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientQueueBar.module.css';

interface AmbientQueueBarProps {
  t: AmbientPageCopy;
  count: number;
  /** All of it together, or null when a length isn't known. */
  seconds: number | null;
  onOpen(): void;
  onPlay(): void;
}

/** Floats at the foot of the page while something is queued: what waits, a way to change it, and Play. */
export function AmbientQueueBar({ t, count, seconds, onOpen, onPlay }: AmbientQueueBarProps) {
  const queued = count === 1 ? t.queuedOne : fill(t.queued, { n: count });
  return (
    <section className={styles.bar} aria-label={t.queueAria}>
      <button type="button" className={styles.open} aria-haspopup="dialog" onClick={onOpen}>
        <span className={styles.text}>
          {queued}
          {seconds === null ? null : <span className={styles.length}> · {lengthLabel(seconds, t)}</span>}
        </span>
        <Icon name="up" size={15} />
        <span className="visually-hidden">{t.queueOpen}</span>
      </button>
      <button type="button" className={styles.play} aria-label={t.queuePlayAria} onClick={onPlay}>
        <Icon name="play" size={14} />
        {t.featurePlay}
      </button>
    </section>
  );
}
