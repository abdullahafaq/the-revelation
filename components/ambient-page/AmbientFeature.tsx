import { Icon } from '@/components/ui/Icon';
import type { AmbientPageCopy, AmbientSurah } from '@/lib/ambient/types';
import type { ReaderImage } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientFeature.module.css';

interface AmbientFeatureProps {
  t: AmbientPageCopy;
  surah: AmbientSurah;
  image: ReaderImage;
  /** Where they stopped on this device, or null for the first-visit suggestion. */
  ayah: number | null;
  /** False until this device has been read, so a suggestion never flashes before "Continue". */
  ready: boolean;
  onPlay(surah: number, ayah: number): void;
}

/** The large card at the top: carry on from last time, or one surah to start with. */
export function AmbientFeature({ t, surah, image, ayah, ready, onPlay }: AmbientFeatureProps) {
  return (
    <section
      className={styles.card}
      aria-label={t.featureAria}
      data-ready={ready || undefined}
      style={image.base ? { backgroundColor: image.base } : undefined}
    >
      <picture className={styles.picture}>
        {image.portrait ? <source media="(max-width: 743px)" srcSet={image.portrait} /> : null}
        <img
          src={image.src}
          alt=""
          width={image.width}
          height={image.height}
          className={styles.image}
          style={image.focal ? { objectPosition: image.focal } : undefined}
          decoding="async"
        />
      </picture>
      <div className={styles.words}>
        <p className={styles.kicker}>{ayah === null ? t.suggestedKicker : t.continueKicker}</p>
        <h2 className={styles.title}>
          {surah.name}
          <span lang="ar" dir="rtl" className={styles.arabic}>
            {surah.nameArabic}
          </span>
        </h2>
        <p className={styles.meta}>
          {ayah === null
            ? fill(t.featureMeta, { meaning: surah.meaning, n: surah.versesCount })
            : fill(t.featureContinueMeta, { meaning: surah.meaning, n: ayah, total: surah.versesCount })}
        </p>
        <button
          type="button"
          className={styles.play}
          aria-label={fill(t.playAria, { surah: surah.name })}
          onClick={() => onPlay(surah.number, ayah ?? 1)}
        >
          <Icon name="play" size={16} />
          {t.featurePlay}
        </button>
      </div>
    </section>
  );
}
