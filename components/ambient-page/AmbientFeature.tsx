import { Icon } from '@/components/ui/Icon';
import { lengthLabel } from '@/lib/ambient/length-label';
import type { AmbientPageCopy, AmbientSurah } from '@/lib/ambient/types';
import type { Heard } from '@/lib/ambient/up-next-store';
import { fill } from '@/lib/text/template';
import styles from './AmbientFeature.module.css';

interface AmbientFeatureProps {
  t: AmbientPageCopy;
  surah: AmbientSurah;
  /** Where they stopped on this device, or null for the suggestion. */
  heard: Heard | null;
  /** False until this device has been read, so a suggestion never flashes before "Continue". */
  ready: boolean;
  onPlay(surah: number, ayah: number): void;
}

/** The card under the header: carry on from last time, or one surah to start with. */
export function AmbientFeature({ t, surah, heard, ready, onPlay }: AmbientFeatureProps) {
  const seconds = heard ? heard.leftSeconds : surah.seconds;
  const length = seconds ? lengthLabel(seconds, t) : null;
  const facts = [
    heard ? fill(t.featureAyah, { n: heard.ayah, total: surah.versesCount }) : surah.meaning,
    length ? fill(heard ? t.aboutLeft : t.about, { length }) : null,
  ].filter(Boolean);
  return (
    <section className={styles.card} aria-label={t.featureAria} data-ready={ready || undefined}>
      <div className={styles.words}>
        <p className={styles.kicker}>{heard ? t.continueKicker : t.suggestedKicker}</p>
        <h2 className={styles.title}>{surah.name}</h2>
        <p className={styles.meta}>{facts.join(' · ')}</p>
        <button
          type="button"
          className={styles.play}
          aria-label={fill(heard ? t.continueAria : t.playAria, { surah: surah.name })}
          onClick={() => onPlay(surah.number, heard?.ayah ?? 1)}
        >
          <Icon name="play" size={15} />
          {heard ? t.featureContinue : t.featurePlay}
        </button>
      </div>
      <p lang="ar" dir="rtl" className={styles.arabic}>
        {surah.nameArabic}
      </p>
    </section>
  );
}
