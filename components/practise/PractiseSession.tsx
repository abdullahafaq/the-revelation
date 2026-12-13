'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import readerStyles from '@/components/reader/Reader.module.css';
import { type DisplayCopy, RecitationBar } from '@/components/recite/RecitationBar';
import { RecitedVerses } from '@/components/recite/RecitedVerses';
import styles from '@/components/recite/SessionScreen.module.css';
import { surahNameFont } from '@/components/ui/surah-name-font';
import type { Verse } from '@/lib/qf/types';
import { countAyahs, type Passage, placeInPassage } from '@/lib/recite/passage';
import { passageLabel } from '@/lib/recite/passage-label';
import type { PractiseData } from '@/lib/recite/practise-types';
import { isRecitedWord, type ReciteSessionState } from '@/lib/recite/state';
import type { VisibilityMode, WordPosition } from '@/lib/recite/types';
import { useDisplayPrefs } from '@/lib/recite/use-display-prefs';
import type { PractiseRun } from '@/lib/recite/use-practise-run';
import { useSurahVerses } from '@/lib/recite/use-surah-verses';
import { fill } from '@/lib/text/template';
import { useFocusedScreen } from '@/lib/ui/use-focused-screen';
import sessionStyles from './PractiseSession.module.css';

/** What is shown before it is recited. */
export type Prompt =
  | { kind: 'visibility'; mode: VisibilityMode }
  /** Test me: the first few words of one ayah, and nothing else. */
  | { kind: 'opening'; surah: number; ayah: number; words: number };

interface PractiseSessionProps {
  data: PractiseData;
  displayCopy: DisplayCopy;
  run: PractiseRun;
  passage: Passage;
  /** Verses of the whole passage before this part of it, when Continue picked it up in the middle. */
  before: number;
  prompt: Prompt;
  hideTranslation: boolean;
  onHideTranslation(hide: boolean): void;
  /** The verse reached, counted through the whole passage, so it can be picked up again. */
  onPlace(place: number): void;
  onStop(): void;
}

/** The first word not yet said from where the reciter is: what Peek shows. */
function nextUnsaid(
  surah: number,
  verses: readonly Verse[],
  session: ReciteSessionState,
): WordPosition | null {
  const at = session.activeWord?.surah === surah ? session.activeWord : null;
  for (const verse of verses) {
    if (at && verse.number < at.ayah) continue;
    for (const { position } of verse.words) {
      if (at && verse.number === at.ayah && position <= at.word) continue;
      const word = { surah, ayah: verse.number, word: position };
      if (!isRecitedWord(session, word)) return word;
    }
  }
  return null;
}

/** Reciting a passage: words appear as they are said, with a peek, a pause and one surah on screen at a time. */
export function PractiseSession({
  data,
  displayCopy,
  run,
  passage,
  before,
  prompt,
  hideTranslation,
  onHideTranslation,
  onPlace,
  onStop,
}: PractiseSessionProps) {
  const { copy, surahs } = data;
  const { prefs, updatePrefs } = useDisplayPrefs();
  const [shown, setShown] = useState(prompt.kind === 'visibility' && prompt.mode === 'show');
  useFocusedScreen();

  const nameOf = useMemo(() => {
    const names = new Map(surahs.map((s) => [s.number, s.name]));
    return (surah: number) => names.get(surah);
  }, [surahs]);

  // The parts of one surah are read together (two slips in Al-Mulk); the next surah replaces them.
  const part = passage[run.partIndex] ?? passage[0];
  const surah = surahs.find((s) => s.number === part?.surah);
  const group = useMemo(() => {
    let start = run.partIndex;
    let end = run.partIndex;
    while (start > 0 && passage[start - 1]?.surah === part?.surah) start--;
    while (passage[end + 1]?.surah === part?.surah) end++;
    return {
      parts: passage.slice(start, end + 1),
      next: passage.slice(run.partIndex + 1, run.partIndex + 2),
    };
  }, [part, passage, run.partIndex]);
  const first = group.parts[0]?.fromAyah ?? 1;
  const last = group.parts.at(-1)?.toAyah ?? 1;
  const { verses: fetched, status, retry } = useSurahVerses(part?.surah ?? null, first, last);
  const verses = useMemo(
    () =>
      fetched.filter(
        (v) =>
          v.key.startsWith(`${part?.surah}:`) &&
          group.parts.some((p) => v.number >= p.fromAyah && v.number <= p.toAyah),
      ),
    [fetched, group.parts, part],
  );

  const { learnWordCounts, setHiding } = run;
  useEffect(() => learnWordCounts(verses), [learnWordCounts, verses]);
  useEffect(() => setHiding(!shown), [setHiding, shown]);

  // Each surah starts from its top, as a new page does.
  const surahNumber = surah?.number;
  const previousSurah = useRef(surahNumber);
  useEffect(() => {
    if (previousSurah.current === surahNumber) return;
    previousSurah.current = surahNumber;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [surahNumber]);

  // While paused, a tap on a word also plays it, straight from Quran Foundation.
  const wordAudio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => wordAudio.current?.pause(), []);
  const paused = run.phase === 'paused';
  useEffect(() => {
    if (!paused) wordAudio.current?.pause();
  }, [paused]);
  const tapWord = (word: WordPosition, hidden: boolean) => {
    if (hidden) run.peek(word);
    if (!paused) return;
    const url = verses
      .find((v) => v.number === word.ayah)
      ?.words.find((w) => w.position === word.word)?.audioUrl;
    if (!url) return;
    wordAudio.current?.pause();
    wordAudio.current = new Audio(url);
    void wordAudio.current.play().catch(() => undefined);
  };

  // Until the new surah's first word is heard, the reciter is at its start, not at the last one's end.
  const at = run.session.activeWord?.surah === surahNumber ? run.session.activeWord : null;
  const place =
    before +
    ((at && placeInPassage(passage, at)) ??
      placeInPassage(passage, { surah: surahNumber ?? 0, ayah: part?.fromAyah ?? 1 }) ??
      1);
  const placed = useRef(onPlace);
  placed.current = onPlace;
  useEffect(() => placed.current(place), [place]);

  if (!surah) return null;

  const prompted = (ayah: number, word: number): boolean => {
    if (shown) return true;
    if (prompt.kind === 'visibility') return prompt.mode === 'first' && word === 1;
    return prompt.surah === surah.number && prompt.ayah === ayah && word <= prompt.words;
  };

  const unsaid = nextUnsaid(surah.number, verses, run.session);
  const title = passageLabel(group.parts, nameOf, copy);

  return (
    <div className={`${readerStyles.reader} ${styles.shell}`} data-player="true">
      <div className={readerStyles.page}>
        <div className={readerStyles.list}>
          <header className={styles.head}>
            <div>
              <p className={styles.kicker}>
                {prompt.kind === 'opening' ? copy.sessionTest : copy.sessionMemory}
              </p>
              <h1 className={styles.title}>{title}</h1>
            </div>
            <span lang="ar" dir="rtl" className={`${surahNameFont.variable} ${styles.arabicName}`}>
              {surah.nameArabic}
            </span>
          </header>
          <RecitedVerses
            surah={surah}
            verses={verses}
            status={status}
            session={run.session}
            prompted={prompted}
            hint={run.hint}
            translated={hideTranslation ? new Set() : shown ? null : run.finished}
            wordByWord={prefs.wordByWord}
            copy={copy}
            onWord={tapWord}
            onRetry={retry}
          />
          {group.next.length > 0 ? (
            <button type="button" className={sessionStyles.next} onClick={run.advance}>
              {fill(copy.nextPart ?? '', { passage: passageLabel(group.next, nameOf, copy) })}
            </button>
          ) : null}
        </div>
      </div>
      <RecitationBar
        title={title}
        copy={copy}
        displayCopy={displayCopy}
        prefs={prefs}
        onPrefs={updatePrefs}
        tool={
          shown
            ? null
            : {
                icon: 'search',
                label: copy.toolPeek ?? '',
                onClick: () => {
                  if (unsaid) run.peek(unsaid);
                },
              }
        }
        switches={[
          {
            id: 'words',
            label: copy.wordsRow ?? '',
            on: copy.rowShown ?? '',
            off: copy.rowHidden ?? '',
            value: shown,
            onChange: setShown,
          },
          {
            id: 'translation',
            label: copy.translationRow ?? '',
            on: copy.rowShown ?? '',
            off: copy.rowHidden ?? '',
            value: !hideTranslation,
            onChange: (show) => onHideTranslation(!show),
          },
        ]}
        place={{ n: place, total: before + countAyahs(passage) }}
        elapsedSeconds={run.elapsedSeconds}
        paused={paused}
        error={run.error}
        onPause={run.pause}
        onContinue={run.resume}
        onStop={onStop}
      />
    </div>
  );
}
