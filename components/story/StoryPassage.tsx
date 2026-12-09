import type { StoryAyah, StoryClipControls, StoryCopy } from '@/lib/story/types';
import { AyahText } from './AyahText';
import { PlayAyah } from './PlayAyah';
import styles from './StoryPassage.module.css';

interface StoryPassageProps {
  ayah: StoryAyah;
  clip: StoryClipControls;
  t: StoryCopy;
}

/** The ayahs a step tells of, under a hairline in its panel, with their recitation. */
export function StoryPassage({ ayah, clip, t }: StoryPassageProps) {
  return (
    <div className={styles.passage}>
      <AyahText ayah={ayah} arabicClassName={styles.arabic} translationClassName={styles.translation} />
      <div className={styles.row}>
        <PlayAyah ayah={ayah} clip={clip} size="passage" t={t} />
        <span className={styles.ref}>{ayah.ref}</span>
      </div>
    </div>
  );
}
