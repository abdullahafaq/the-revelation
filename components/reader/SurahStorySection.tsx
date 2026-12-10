import { copy } from '@/lib/content/copy';
import type { ReaderData } from '@/lib/reader/types';
import { ordinal } from '@/lib/text/ordinal';
import styles from './SurahStorySection.module.css';

interface SurahStorySectionProps {
  data: ReaderData;
}

/**
 * Server-rendered story context for the surah with clear When / Where / Why headings, so readers
 * without JS, search engines and answer engines can read the surah's story directly in the HTML.
 */
export function SurahStorySection({ data }: SurahStorySectionProps) {
  const { surah, story, era } = data;
  const placeName = surah.place === 'madinah' ? copy('surah.placeMadinah') : copy('surah.placeMakkah');
  const whenText = story.moment
    ? copy('surah.storySectionWhenText', { year: story.moment.year, stage: story.moment.stage })
    : copy('surah.storySectionWhenFallback', {
        years: era.years,
        era: era.title,
        ordinal: ordinal(surah.revealed),
      });
  const whereLead = story.moment?.place ?? copy('surah.storySectionWhereFallback', { place: placeName });

  return (
    <section className={styles.wrap} aria-labelledby="surah-story-heading">
      <div className={styles.card}>
        <h2 id="surah-story-heading" className={styles.heading}>
          {copy('surah.storySectionHeading', { surah: surah.name })}
        </h2>
        <div className={styles.grid}>
          <div className={styles.block}>
            <h3 className={styles.subhead}>{copy('surah.storySectionWhen')}</h3>
            <p className={styles.text}>{whenText}</p>
          </div>
          <div className={styles.block}>
            <h3 className={styles.subhead}>{copy('surah.storySectionWhere')}</h3>
            <p className={styles.text}>{whereLead}</p>
            {story.moment?.happening ? <p className={styles.text}>{story.moment.happening}</p> : null}
          </div>
          <div className={styles.blockWide}>
            <h3 className={styles.subhead}>{copy('surah.storySectionWhy')}</h3>
            {story.behind.length > 0 ? (
              <div className={styles.paragraphs}>
                {story.behind.map((item) => (
                  <div key={`${item.verses ?? 'surah'}:${item.source}`} className={styles.paragraph}>
                    <p className={styles.text}>{item.text}</p>
                    <p className={styles.source}>
                      {copy('surah.storySectionSource', { source: item.source })}
                    </p>
                  </div>
                ))}
              </div>
            ) : story.line ? (
              <p className={styles.text}>{story.line}</p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
