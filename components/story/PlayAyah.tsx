import { Icon } from '@/components/ui/Icon';
import type { StoryAyah, StoryClipControls, StoryCopy } from '@/lib/story/types';
import styles from './PlayAyah.module.css';

interface PlayAyahProps {
  ayah: StoryAyah;
  clip: StoryClipControls;
  /** 36 px in a step, 44 px on the key ayah, 40 px on the ending; each keeps a 44 px target. */
  size: 'passage' | 'key' | 'end';
  /** A light disc on the paintings, a navy one on the ivory ending. */
  tone?: 'light' | 'ink';
  t: { story: Pick<StoryCopy['story'], 'playAria'> };
}

/** Plays or pauses a passage's recitation. The name stays constant and aria-pressed carries the state; pressed from the click on, while it loads too. */
export function PlayAyah({ ayah, clip, size, tone = 'light', t }: PlayAyahProps) {
  const on = clip.playing === ayah.key;
  return (
    <button
      type="button"
      className={styles.play}
      data-size={size}
      data-tone={tone}
      aria-pressed={on}
      aria-busy={(on && clip.loading) || undefined}
      aria-label={t.story.playAria}
      onClick={() => clip.toggle(ayah)}
    >
      <Icon name={on ? 'pause' : 'play'} className={styles.icon} data-nudge={!on || undefined} />
    </button>
  );
}
