import type { CSSProperties } from 'react';
import { Icon } from '@/components/ui/Icon';
import type { PractiseSurah } from '@/lib/recite/practise-types';
import styles from './StoryCard.module.css';

export interface StoryOpener {
  /** The surah whose story is on its way, if any. */
  loading: number | null;
  open(surah: number, button: HTMLElement): void;
}

interface StoryCardProps {
  copy: Record<string, string>;
  surah: PractiseSurah | undefined;
  story: StoryOpener;
}

/** The surah's own painting and its one line, with the way to its story. It opens only when tapped. */
export function StoryCard({ copy, surah, story }: StoryCardProps) {
  if (!surah?.story) return null;
  const { line, image, focal } = surah.story;
  const loading = story.loading === surah.number;
  return (
    <button
      type="button"
      className={styles.card}
      style={
        { '--story-image': `url(${image})`, ...(focal ? { '--story-focal': focal } : {}) } as CSSProperties
      }
      aria-busy={loading || undefined}
      onClick={(event) => story.open(surah.number, event.currentTarget)}
    >
      <span className={styles.kicker}>{copy.storyKicker}</span>
      <span className={styles.line}>{line}</span>
      <span className={styles.watch} data-loading={loading || undefined}>
        <Icon name="story" size={16} />
        {copy.storyOpen}
        <span className="visually-hidden">: {surah.name}</span>
      </span>
    </button>
  );
}
