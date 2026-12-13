import type { ReaderCopy, SurahLink } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import styles from './AmbientEndCard.module.css';

interface AmbientEndCardProps {
  t: ReaderCopy['surah'];
  surahName: string;
  /** The sleep timer stopped it here ("End of surah"), so nothing follows. */
  asleep: boolean;
  next: SurahLink | null;
  onNext(next: SurahLink): void;
  onExit(): void;
}

/** What stands in the words' place once the surah is over: the next one for a moment, or the end. */
export function AmbientEndCard({ t, surahName, asleep, next, onNext, onExit }: AmbientEndCardProps) {
  return (
    <div className={styles.card}>
      {next && !asleep ? (
        <>
          <p className={styles.kicker}>{t.ambientNextKicker}</p>
          <h2 className={styles.title}>{fill(t.ambientNextTitle, { surah: next.name })}</h2>
          <p className={styles.sub}>
            {fill(t.ambientNextSub, { meaning: next.meaning, n: next.versesCount })}
          </p>
          <button type="button" className={styles.action} onClick={() => onNext(next)}>
            {t.ambientNextNow}
          </button>
        </>
      ) : (
        <>
          <h2 className={styles.title}>
            {asleep ? fill(t.ambientSleepCardTitle, { surah: surahName }) : t.ambientEndTitle}
          </h2>
          <p className={styles.sub}>{asleep ? t.ambientSleepEnded : t.ambientEndSub}</p>
          <button type="button" className={styles.action} onClick={onExit}>
            {t.ambientExit}
          </button>
        </>
      )}
    </div>
  );
}
