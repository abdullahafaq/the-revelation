import type { ReaderCopy, SurahLink } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientEndCard.module.css';

export type NextSurah = Pick<SurahLink, 'number' | 'name' | 'meaning' | 'versesCount'>;

interface AmbientEndCardProps {
  t: ReaderCopy['surah'];
  surahName: string;
  next: NextSurah | null;
  /** The next surah is about to start by itself. */
  counting: boolean;
  /** Why it rests here, when there is something to say. */
  reason: string | null;
  onNext(): void;
  onCancel(): void;
  onAgain(): void;
  onExit(): void;
}

/** What stands in the words' place once the surah is over: the next one about to start, or a rest. */
export function AmbientEndCard(props: AmbientEndCardProps) {
  const { t, next } = props;
  if (next && props.counting)
    return (
      <div className={styles.card}>
        <h2 className={styles.title}>{fill(t.ambientNextTitle, { surah: next.name })}</h2>
        {/* Without the surah list only its number is known. */}
        {next.meaning ? (
          <p className={styles.sub}>
            {fill(t.ambientNextSub, { meaning: next.meaning, n: next.versesCount })}
          </p>
        ) : null}
        <div className={styles.actions}>
          <button type="button" className={styles.action} onClick={props.onNext}>
            {t.ambientNextNow}
          </button>
          <button type="button" className={`${styles.action} ${styles.quiet}`} onClick={props.onCancel}>
            {t.ambientNextCancel}
          </button>
        </div>
      </div>
    );
  return (
    <div className={styles.card}>
      <h2 className={styles.title}>{fill(t.ambientSleepCardTitle, { surah: props.surahName })}</h2>
      {props.reason ? <p className={styles.sub}>{props.reason}</p> : null}
      <div className={styles.actions}>
        <button type="button" className={styles.action} onClick={props.onAgain}>
          {t.ambientPlayAgain}
        </button>
        {next ? (
          <button type="button" className={`${styles.action} ${styles.quiet}`} onClick={props.onNext}>
            {fill(t.ambientPlayNext, { surah: next.name })}
          </button>
        ) : null}
        <button type="button" className={`${styles.action} ${styles.quiet}`} onClick={props.onExit}>
          {t.ambientExit}
        </button>
      </div>
    </div>
  );
}
