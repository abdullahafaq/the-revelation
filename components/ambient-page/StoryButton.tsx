import { Icon } from '@/components/ui/Icon';
import { Tooltip } from '@/components/ui/Tooltip';
import type { AmbientPageCopy } from '@/lib/ambient/types';
import { fill } from '@/lib/text/template';
import styles from './StoryButton.module.css';

interface StoryButtonProps {
  t: AmbientPageCopy;
  surah: { number: number; name: string };
  loading: boolean;
  onStory(surah: number, button: HTMLElement): void;
}

/** A row's gold sparkle: watch how the surah came down before listening. Nothing else opens a story. */
export function StoryButton({ t, surah, loading, onStory }: StoryButtonProps) {
  return (
    <span className={styles.wrap}>
      <Tooltip content={t.storyWatch}>
        <button
          type="button"
          className={styles.button}
          data-loading={loading || undefined}
          aria-busy={loading || undefined}
          aria-label={fill(t.storyAria, { surah: surah.name })}
          onClick={(event) => onStory(surah.number, event.currentTarget)}
        >
          <Icon name="story" size={19} />
        </button>
      </Tooltip>
    </span>
  );
}
