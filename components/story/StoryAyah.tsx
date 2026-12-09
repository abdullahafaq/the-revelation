import { Divider } from '@/components/ui/Divider';
import { ayahFontSize } from '@/lib/story/navigate';
import type { StoryClipControls, StoryScreenProps } from '@/lib/story/types';
import { fill } from '@/lib/text/template';
import { AyahText } from './AyahText';
import { PlayAyah } from './PlayAyah';
import styles from './StoryAyah.module.css';
import entrance from './StoryEntrance.module.css';
import { StoryScroll } from './StoryScroll';

interface StoryAyahProps extends StoryScreenProps<'ayah'> {
  clip: StoryClipControls;
}

/** The part's key ayah, centred on the darkened painting, with what it answered and its recitation. */
export function StoryAyah({ screen, t, narrow, clip }: StoryAyahProps) {
  const { ayah, context, source } = screen;
  const chars = ayah.verses.reduce((sum, verse) => sum + verse.text.length, 0);
  return (
    <StoryScroll className={`${styles.inner} ${entrance.panel}`}>
      <p className={styles.eyebrow}>{t.story.keyAyahLabel}</p>
      {context ? <p className={styles.context}>{context}</p> : null}
      <AyahText
        ayah={ayah}
        arabicClassName={styles.arabic}
        translationClassName={styles.translation}
        arabicSize={ayahFontSize(chars, narrow)}
      >
        <div className={styles.rule} aria-hidden="true">
          <Divider />
        </div>
      </AyahText>
      <div className={styles.row}>
        <PlayAyah ayah={ayah} clip={clip} size="key" t={t} />
        <span className={styles.ref}>{ayah.ref}</span>
      </div>
      {source ? <p className={styles.source}>{fill(t.story.sourceLabel, { source })}</p> : null}
    </StoryScroll>
  );
}
