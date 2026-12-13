import { Icon } from '@/components/ui/Icon';
import type { AmbientPageCopy } from '@/lib/ambient/types';
import { fill } from '@/lib/text/template';
import styles from './QueueButton.module.css';

interface QueueButtonProps {
  t: AmbientPageCopy;
  surah: { number: number; name: string };
  added: boolean;
  /** On a painting, or on the ivory page. */
  tone: 'art' | 'page';
  onQueue(surah: number): void;
}

/** The round +, which turns into a gold tick once the surah is in Up next. */
export function QueueButton({ t, surah, added, tone, onQueue }: QueueButtonProps) {
  return (
    <button
      type="button"
      className={styles.button}
      data-tone={tone}
      aria-pressed={added}
      aria-label={fill(added ? t.addedAria : t.addAria, { surah: surah.name })}
      onClick={() => onQueue(surah.number)}
    >
      <Icon name={added ? 'check' : 'plus'} size={18} />
    </button>
  );
}
