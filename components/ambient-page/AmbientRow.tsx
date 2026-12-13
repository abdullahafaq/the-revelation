import { memo } from 'react';
import { Icon } from '@/components/ui/Icon';
import { lengthLabel } from '@/lib/ambient/length-label';
import type { AmbientPageCopy, AmbientSurah } from '@/lib/ambient/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientRow.module.css';
import { QueueButton } from './QueueButton';
import { StoryButton } from './StoryButton';

interface AmbientRowProps {
  surah: AmbientSurah;
  t: AmbientPageCopy;
  added: boolean;
  onPlay(surah: number): void;
  onQueue(surah: number): void;
  /** Its story has been asked for and is on its way. */
  storyLoading: boolean;
  onStory(surah: number, button: HTMLElement): void;
}

/** One surah in the full list: play, its names and length, its story, and + for the queue. The rest of it plays. */
export const AmbientRow = memo(function AmbientRow(props: AmbientRowProps) {
  const { surah, t, added, onPlay, onQueue } = props;
  return (
    <li className={styles.row}>
      <button
        type="button"
        className={styles.play}
        data-play={surah.number}
        aria-label={fill(t.playAria, { surah: surah.name })}
        onClick={() => onPlay(surah.number)}
      >
        <Icon name="play" size={14} />
      </button>
      <span className={styles.words}>
        <span className={styles.title}>
          <span className={styles.number}>{surah.number}</span>
          <span className={styles.name}>{surah.name}</span>
        </span>
        <span className={styles.meta}>
          <span className={styles.meaning}>{surah.meaning}</span>
          {surah.seconds === null ? null : (
            <span className={styles.length}> · {lengthLabel(surah.seconds, t)}</span>
          )}
        </span>
      </span>
      <span lang="ar" dir="rtl" className={styles.arabic}>
        {surah.nameArabic}
      </span>
      <StoryButton t={t} surah={surah} loading={props.storyLoading} onStory={props.onStory} />
      <QueueButton t={t} surah={surah} added={added} onQueue={onQueue} />
    </li>
  );
});
