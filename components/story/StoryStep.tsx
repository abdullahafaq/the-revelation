import type { ReactNode } from 'react';
import type { StoryScreenProps } from '@/lib/story/types';
import { fill } from '@/lib/text/template';
import entrance from './StoryEntrance.module.css';
import { StoryScroll } from './StoryScroll';
import styles from './StoryStep.module.css';

interface StoryStepProps extends StoryScreenProps<'step'> {
  /** The step's passage with its play button, when it has one. */
  ayah?: ReactNode;
}

/** A moment in the part: a glass panel low on the painting, on the side the part's framing leaves free. */
export function StoryStep({ part, screen, t, ayah }: StoryStepProps) {
  return (
    <StoryScroll className={part.stage.side === 'right' ? `${styles.inner} ${styles.right}` : styles.inner}>
      <article className={`${styles.panel} ${entrance.panel}`}>
        <h2 className={styles.heading}>{screen.heading}</h2>
        {screen.text ? <p className={styles.text}>{screen.text}</p> : null}
        {ayah}
        {screen.source ? (
          <p className={styles.source}>{fill(t.story.sourceLabel, { source: screen.source })}</p>
        ) : null}
      </article>
    </StoryScroll>
  );
}
