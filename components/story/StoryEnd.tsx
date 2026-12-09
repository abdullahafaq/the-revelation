import { Button } from '@/components/ui/Button';
import { Divider } from '@/components/ui/Divider';
import { readerHref } from '@/lib/quran/route-params';
import type { StoryScreenProps } from '@/lib/story/types';
import { fill } from '@/lib/text/template';
import styles from './StoryEnd.module.css';
import entrance from './StoryEntrance.module.css';
import { StoryScroll } from './StoryScroll';

/** The last screen of a part: the surahs revealed in it, and a glimpse of the next part. */
export function StoryEnd({ part, screen, t }: StoryScreenProps<'end'>) {
  const { chips, more, next } = screen;
  return (
    <StoryScroll className={styles.inner}>
      <article className={`${styles.panel} ${entrance.panel}`}>
        <p className={styles.eyebrow}>{fill(t.story.endKicker, { n: part.part, years: part.years })}</p>
        <h2 className={styles.heading}>{t.story.surahsFromThisTime}</h2>
        <div className={styles.chips}>
          {chips.map((chip) => (
            <Button
              key={chip.number}
              href={readerHref(chip.number)}
              variant="glass"
              tone="art"
              size="sm"
              className={styles.chip}
              aria-label={fill(t.story.surahChipAria, { n: chip.number, surah: chip.name })}
            >
              <span className={styles.number}>{chip.number}</span> {chip.name}
            </Button>
          ))}
          {more > 0 ? <span className={styles.more}>{fill(t.story.moreSurahs, { n: more })}</span> : null}
        </div>
        <div className={styles.rule} aria-hidden="true">
          <Divider />
        </div>
        <p className={styles.next}>
          {t.story.nextLabel}{' '}
          <span className={styles.teaser}>
            {fill(t.story.nextTeaser, { n: next.part, title: next.title })}
          </span>
        </p>
      </article>
    </StoryScroll>
  );
}
