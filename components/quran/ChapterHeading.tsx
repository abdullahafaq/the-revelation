import type { IndexChapter, QuranIndexCopy } from '@/lib/quran/index-types';
import { fill } from '@/lib/text/template';
import styles from './ChapterHeading.module.css';

interface ChapterHeadingProps {
  chapter: IndexChapter;
  count: number;
  /** The Hijrah moment: the heading becomes the painted banner where the Madinan surahs begin. */
  banner: boolean;
  t: QuranIndexCopy['quran'];
}

/** A Journey chapter above its surahs in revelation order (QuranIndex board, D-Quran-Rev). */
export function ChapterHeading({ chapter, count, banner, t }: ChapterHeadingProps) {
  const countText = count === 1 ? t.countSurahOne : fill(t.countSurahs, { n: count });
  // The banner sets the years in gold, so the title template is split around them.
  const [beforeYears = '', afterYears = ''] = t.chapterTitle.split('{years}');
  if (banner) {
    return (
      <div className={styles.banner}>
        <span className={[styles.dot, styles.bannerDot].join(' ')} aria-hidden="true" />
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
              {t.hijrahDividerSub} <span className={styles.bannerCount}>{countText}</span>
            </p>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className={styles.heading}>
      <span className={styles.dot} aria-hidden="true" />
      {/* biome-ignore lint/performance/noImgElement: images are served unoptimised by design (next.config). */}
      <img
        src={chapter.image.src}
        alt=""
        width={chapter.image.width}
        height={chapter.image.height}
        className={styles.thumb}
        loading="lazy"
        decoding="async"
      />
      <div className={styles.text}>
        <h2 className={styles.title}>
          {fill(t.chapterTitle, { years: chapter.years, title: chapter.title })}{' '}
          <span className={styles.count}>{countText}</span>
        </h2>
        <p className={styles.line}>{chapter.line}</p>
      </div>
    </div>
  );
}
