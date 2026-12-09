import type { StoryScreenProps } from '@/lib/story/types';
import { fill } from '@/lib/text/template';
import entrance from './StoryEntrance.module.css';
import styles from './StoryOpener.module.css';
import { StoryScroll } from './StoryScroll';

/** A part's first screen: its calligraphy glowing over the painting, then its title and intro. */
export function StoryOpener({ part, total, t }: StoryScreenProps<'open'>) {
  const { calligraphy } = part;
  return (
    <StoryScroll className={styles.inner}>
      {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
      <img
        className={`${styles.calligraphy} ${entrance.calligraphy}`}
        src={calligraphy.src}
        alt={calligraphy.alt}
        width={calligraphy.width}
        height={calligraphy.height}
        decoding="async"
      />
      <div className={`${styles.panel} ${entrance.panel}`}>
        <p className={styles.eyebrow}>
          {fill(t.story.openKicker, { n: part.part, parts: total, years: part.years, place: part.place })}
        </p>
        <h2 className={styles.title}>{part.title}</h2>
        <p className={styles.intro}>{part.intro}</p>
      </div>
    </StoryScroll>
  );
}
