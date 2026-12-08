import { starPath } from '@/lib/ui/star';
import styles from './Divider.module.css';

const STAR = starPath(6, 6, 6);

export function Divider({ className }: { className?: string }) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: an <hr> cannot hold the star svg.
    <div role="separator" className={[styles.divider, className ?? ''].filter(Boolean).join(' ')}>
      <svg className={styles.star} viewBox="0 0 12 12" aria-hidden="true">
        <path d={STAR} />
      </svg>
    </div>
  );
}
