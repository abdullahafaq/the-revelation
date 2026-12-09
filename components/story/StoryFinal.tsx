import { Button } from '@/components/ui/Button';
import { Divider } from '@/components/ui/Divider';
import { Icon } from '@/components/ui/Icon';
import { readerHref } from '@/lib/quran/route-params';
import { HIDDEN_PAGES } from '@/lib/routes/hidden-pages';
import { yearPct } from '@/lib/story/navigate';
import type { StoryChip, StoryClipControls, StoryPartView, StoryScreenProps } from '@/lib/story/types';
import { fill } from '@/lib/text/template';
import { AyahText } from './AyahText';
import { PlayAyah } from './PlayAyah';
import entrance from './StoryEntrance.module.css';
import styles from './StoryFinal.module.css';
import { StoryScroll } from './StoryScroll';

interface StoryFinalProps extends StoryScreenProps<'final'> {
  parts: readonly StoryPartView[];
  firstSurah: StoryChip;
  clip: StoryClipControls;
  onPart(part: number): void;
}

/**
 * The ending, on the light painting: Akmaltu in navy, the ayah it comes from with where and when it
 * came down, the whole story in one line, and two ways on.
 */
export function StoryFinal({ part, screen, t, narrow, parts, firstSurah, clip, onPart }: StoryFinalProps) {
  const { ayah, context, source } = screen;
  const { calligraphy } = part;
  const note = [context, source ? fill(t.story.sourceLabel, { source }) : null].filter(Boolean).join(' · ');
  // A cut clause reads as an excerpt; the whole verse (when the clause couldn't be matched) is smaller.
  const excerpt = ayah.clause?.cut ? fill(t.story.clauseExcerpt, { text: ayah.translation }) : undefined;
  const first = parts[0];
  const last = parts[parts.length - 1];
  return (
    <StoryScroll className={styles.inner}>
      <article className={`${styles.card} ${entrance.panel}`} data-whole={!ayah.clause?.cut || undefined}>
        <span
          role="img"
          aria-label={calligraphy.alt}
          className={styles.calligraphy}
          style={{
            maskImage: `url(${calligraphy.src})`,
            WebkitMaskImage: `url(${calligraphy.src})`,
            aspectRatio: `${calligraphy.width} / ${calligraphy.height}`,
          }}
        />
        <AyahText
          ayah={ayah}
          tone="ivory"
          translationText={excerpt}
          arabicClassName={styles.arabic}
          translationClassName={styles.translation}
        />
        <div className={styles.row}>
          <PlayAyah ayah={ayah} clip={clip} size="end" tone="ink" t={t} />
          <span className={styles.ref}>{ayah.ref}</span>
        </div>
        {note ? <p className={styles.note}>{note}</p> : null}
        <div className={styles.rule} aria-hidden="true">
          <Divider />
        </div>
        <p className={styles.heading}>{t.story.finalHeading}</p>
        {/* biome-ignore lint/a11y/useSemanticElements: a row of buttons on a line, not a form (the board's group). */}
        <div role="group" aria-label={t.story.timelineAria} className={styles.line}>
          <div className={styles.track} aria-hidden="true" />
          {parts.map((p) => (
            <button
              key={p.part}
              type="button"
              className={styles.mark}
              style={{ left: `${yearPct(p.stage.mark)}%` }}
              aria-label={fill(t.story.partMarkAria, {
                stop: p.stop,
                n: p.part,
                years: p.years,
                title: p.title,
              })}
              onClick={() => onPart(p.part)}
            >
              <span className={styles.dot} />
              <span className={styles.markLabel}>
                {narrow ? (p === first || p === last ? p.stage.mark : '') : p.stop}
              </span>
            </button>
          ))}
        </div>
        <div className={styles.actions}>
          <Button
            href={HIDDEN_PAGES.journey}
            iconEnd={<Icon name="arrow" size={16} className={styles.arrow} />}
          >
            {t.story.walkJourneyButton}
          </Button>
          <Button href={readerHref(firstSurah.number)} variant="link" className={styles.start}>
            {fill(t.story.startReadingButton, { surah: firstSurah.name })}
          </Button>
        </div>
      </article>
    </StoryScroll>
  );
}
