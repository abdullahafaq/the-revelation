import type { IndexChapter, QuranIndexCopy } from '@/lib/quran/index-types';
import { fill } from '@/lib/text/template';
import styles from './ChapterHeading.module.css';

interface ChapterHeadingProps {
  chapter: IndexChapter;
  count: number;
  /** The Hijrah moment: its line says the Madinan surahs begin. */
  hijrah: boolean;
  t: QuranIndexCopy['quran'];
}

/**
 * A Journey chapter above its surahs in revelation order: every era is a painted banner, as the
 * Hijrah was alone before (D-123), so each stretch of the road opens on its own scene.
 */
export function ChapterHeading({ chapter, count, hijrah, t }: ChapterHeadingProps) {
  const countText = count === 1 ? t.countSurahOne : fill(t.countSurahs, { n: count });
  // The banner sets the years in gold, so the title template is split around them.
  const [beforeYears = '', afterYears = ''] = t.chapterTitle.split('{years}');
  return (
    <div className={styles.banner}>
      <span className={styles.dot} aria-hidden="true" />
      <div className={styles.bannerArt}>
        {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
        <img
          src={chapter.image.src}
          alt=""
          width={chapter.image.width}
          height={chapter.image.height}
          className={styles.bannerImage}
          loading="lazy"
          decoding="async"
        />
        <span className={styles.bannerShade} aria-hidden="true" />
        <div className={styles.bannerText}>
          <h2 className={styles.bannerTitle}>
            {fill(beforeYears, { title: chapter.title })}
            <span className={styles.years}>{chapter.years}</span>
            {fill(afterYears, { title: chapter.title })}
          </h2>
          <p className={styles.bannerSub}>
            {hijrah ? t.hijrahDividerSub : chapter.line}{' '}
            <span className={styles.bannerCount}>{countText}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
