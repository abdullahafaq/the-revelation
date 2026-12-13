'use client';

import readerStyles from '@/components/reader/Reader.module.css';
import { surahNameFont } from '@/components/ui/surah-name-font';
import type { Verse } from '@/lib/qf/types';
import type { ReciteSessionState } from '@/lib/recite/state';
import type { ReciteErrorKind, ReciteSurahMeta } from '@/lib/recite/types';
import { useDisplayPrefs } from '@/lib/recite/use-display-prefs';
import type { VersesStatus } from '@/lib/recite/use-surah-verses';
import { useFocusedScreen } from '@/lib/ui/use-focused-screen';
import { type DisplayCopy, RecitationBar } from './RecitationBar';
import { RecitedVerses } from './RecitedVerses';
import styles from './SessionScreen.module.css';

interface ReciteFollowViewProps {
  surah: ReciteSurahMeta;
  verses: readonly Verse[];
  versesStatus: VersesStatus;
  session: ReciteSessionState;
  elapsedSeconds: number;
  paused: boolean;
  error: ReciteErrorKind | null;
  copy: Record<string, string>;
  displayCopy: DisplayCopy;
  onPause(): void;
  onContinue(): void;
  onStop(): void;
  onRetryVerses(): void;
}

/** "Keep reciting" after a verse is found: the surah opens there and follows the reciter. */
export function ReciteFollowView({
  surah,
  verses,
  versesStatus,
  session,
  elapsedSeconds,
  paused,
  error,
  copy,
  displayCopy,
  onPause,
  onContinue,
  onStop,
  onRetryVerses,
}: ReciteFollowViewProps) {
  const { prefs, updatePrefs } = useDisplayPrefs();
  useFocusedScreen();

  return (
    <div className={`${readerStyles.reader} ${styles.shell}`} data-player="true">
      <div className={readerStyles.page}>
        <div className={readerStyles.list}>
          <header className={styles.head}>
            <div>
              <p className={styles.kicker}>{copy.privacyLine}</p>
              <h1 className={styles.title}>{surah.name}</h1>
            </div>
            <span lang="ar" dir="rtl" className={`${surahNameFont.variable} ${styles.arabicName}`}>
              {surah.nameArabic}
            </span>
          </header>
          <RecitedVerses
            surah={surah}
            verses={verses}
            status={versesStatus}
            session={session}
            prompted={null}
            hint={null}
            translated={null}
            wordByWord={prefs.wordByWord}
            copy={copy}
            onRetry={onRetryVerses}
          />
        </div>
      </div>
      <RecitationBar
        title={surah.name}
        copy={copy}
        displayCopy={displayCopy}
        prefs={prefs}
        onPrefs={updatePrefs}
        place={{
          n: session.activeWord?.surah === surah.number ? session.activeWord.ayah : (verses[0]?.number ?? 1),
          total: surah.versesCount,
        }}
        elapsedSeconds={elapsedSeconds}
        paused={paused}
        error={error}
        onPause={onPause}
        onContinue={onContinue}
        onStop={onStop}
      />
    </div>
  );
}
