'use client';

import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import readerStyles from '@/components/reader/Reader.module.css';
import { ListenerOrb, useLoadLabel } from '@/components/recite/ListenerOrb';
import { type DisplayCopy, RecitationBar } from '@/components/recite/RecitationBar';
import { RecitedVerses } from '@/components/recite/RecitedVerses';
import styles from '@/components/recite/SessionScreen.module.css';
import { type LearnStep, learnSteps } from '@/lib/recite/learn';
import {
  type AyahKey,
  ayahKey,
  ayahsOf,
  countAyahs,
  type Passage,
  passageOfAyahs,
  placeInPassage,
} from '@/lib/recite/passage';
import { passageLabel } from '@/lib/recite/passage-label';
import type { PractisePrefs } from '@/lib/recite/practise-store';
import type { PractiseData } from '@/lib/recite/practise-types';
import { initialReciteState } from '@/lib/recite/state';
import { useAyahAudio } from '@/lib/recite/use-ayah-audio';
import { useDisplayPrefs } from '@/lib/recite/use-display-prefs';
import type { PractiseRun } from '@/lib/recite/use-practise-run';
import { useSurahVerses } from '@/lib/recite/use-surah-verses';
import { useFocusedScreen } from '@/lib/ui/use-focused-screen';
import learn from './LearnSession.module.css';

interface LearnSessionProps {
  data: PractiseData;
  displayCopy: DisplayCopy;
  run: PractiseRun;
  /** Called by the run when the last word of a step has been heard. */
  heard: RefObject<() => void>;
  passage: Passage;
  /** Verses of the whole passage before this part of it, when Continue picked it up in the middle. */
  before: number;
  prefs: PractisePrefs;
  onHideTranslation(hide: boolean): void;
  /** The verse reached, counted through the whole passage, so it can be picked up again. */
  onPlace(place: number): void;
  /** The ayahs said from memory, when the steps run out or the reader stops. */
  onFinish(learnt: ReadonlySet<AyahKey>): void;
}

const passageFor = (step: LearnStep) => passageOfAyahs(step.ayahs.map(ayahKey));
const NOTHING_SAID = initialReciteState();

/**
 * Learn: the reciter says an ayah with the microphone off, then the reader says it back with less help each
 * time. Each ayah's turn begins with a tap, which is also what lets a phone open the microphone.
 */
export function LearnSession({
  data,
  displayCopy,
  run,
  heard,
  passage,
  before,
  prefs,
  onHideTranslation,
  onPlace,
  onFinish,
}: LearnSessionProps) {
  const { copy, surahs } = data;
  const display = useDisplayPrefs();
  useFocusedScreen();
  const loadLabel = useLoadLabel(copy);

  const steps = useMemo(() => learnSteps(ayahsOf(passage)), [passage]);
  const [index, setIndex] = useState(0);
  const [learnt, setLearnt] = useState<ReadonlySet<AyahKey>>(new Set());
  /** Whether the current step's own session is open: a pause in the middle then keeps its place. */
  const opened = useRef(false);
  const step = steps[index] as LearnStep;
  const listening = step.kind === 'listen';

  const { prefs: readerPrefs } = display;
  const saved = readerPrefs.reciterId;
  const reciterId =
    saved !== null && saved !== undefined && !data.hiddenReciters.includes(saved)
      ? saved
      : data.defaultReciterId;

  const goTo = (next: number, done: ReadonlySet<AyahKey> = learnt) => {
    const target = steps[next];
    audio.stop();
    if (!target) {
      run.pause();
      onFinish(done);
      return;
    }
    opened.current = false;
    setIndex(next);
    if (target.kind === 'listen') {
      run.pause();
      hear(target);
    } else if (run.phase === 'listening') {
      opened.current = true;
      run.proceed(passageFor(target));
    }
  };

  const audio = useAyahAudio(() => goTo(index + 1));
  const hear = (target: LearnStep) => {
    const [ayah] = target.ayahs;
    if (ayah) audio.play(ayahKey(ayah), reciterId, prefs.repeats);
  };

  // The first ayah plays as the screen opens, still within the Start tap.
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, on opening.
  useEffect(() => hear(step), []);

  heard.current = () => {
    if (listening) return;
    const done =
      step.prompt === 'memory' ? new Set([...learnt, ...step.ayahs.map((ayah) => ayahKey(ayah))]) : learnt;
    setLearnt(done);
    goTo(index + 1, done);
  };

  const yourTurn = () => {
    run.resume();
    if (opened.current) return;
    opened.current = true;
    run.proceed(passageFor(step));
  };
  const sayAgain = () => {
    if (run.phase === 'listening') run.proceed(passageFor(step));
    else {
      opened.current = false;
      yourTurn();
    }
  };
  const hearAgain = () => {
    let at = index;
    while (at > 0 && steps[at]?.kind !== 'listen') at--;
    goTo(at);
  };

  const first = step.ayahs[0];
  const last = step.ayahs.at(-1);
  const surah = surahs.find((s) => s.number === first?.surah);
  const { verses, status, retry } = useSurahVerses(first?.surah ?? null, first?.ayah ?? 1, last?.ayah ?? 1);
  const { learnWordCounts, setHiding } = run;
  useEffect(() => learnWordCounts(verses), [learnWordCounts, verses]);
  const hiding = step.kind === 'say' && step.prompt !== 'text';
  useEffect(() => setHiding(hiding), [setHiding, hiding]);

  const place = before + (first ? (placeInPassage(passage, last ?? first) ?? 1) : 1);
  const placed = useRef(onPlace);
  placed.current = onPlace;
  useEffect(() => placed.current(place), [place]);

  if (!surah || !first) return null;

  const heading = listening
    ? copy.learnListen
    : step.join
      ? copy.learnJoin
      : { text: copy.learnText, 'first-word': copy.learnFirst, memory: copy.learnMemory }[step.prompt];
  const waiting = !listening && run.phase !== 'listening';
  const playing = audio.status === 'playing' || audio.status === 'loading';
  const nameOf = (n: number) => surahs.find((s) => s.number === n)?.name;

  return (
    <div className={`${readerStyles.reader} ${styles.shell}`} data-player="true">
      <div className={readerStyles.page}>
        <div className={readerStyles.list}>
          <header className={styles.head}>
            <div>
              <p className={styles.kicker}>
                {copy.sessionLearn} · {passageLabel(passageFor(step), nameOf, copy)}
              </p>
              <h1 className={styles.title} aria-live="polite">
                {heading}
              </h1>
            </div>
          </header>

          <RecitedVerses
            surah={surah}
            verses={verses}
            status={status}
            session={listening || !opened.current ? NOTHING_SAID : run.session}
            prompted={
              hiding
                ? (_, word) => step.kind === 'say' && step.prompt === 'first-word' && word === 1
                : () => true
            }
            hint={run.hint}
            translated={prefs.hideTranslation || hiding ? new Set() : null}
            wordByWord={readerPrefs.wordByWord}
            copy={copy}
            onWord={(word, hidden) => {
              if (hidden) run.peek(word);
            }}
            onRetry={retry}
          />

          <div className={learn.turn}>
            {audio.status === 'error' ? (
              <p className={learn.hint} role="alert">
                {copy.learnAudioError}
              </p>
            ) : null}
            {waiting ? (
              run.phase === 'loading' ? (
                <p className={learn.hint} role="status">
                  {loadLabel}
                </p>
              ) : (
                <>
                  <ListenerOrb copy={copy} state="idle" label={copy.learnYourTurn ?? ''} onClick={yourTurn} />
                  <p className={learn.hint}>{copy.learnYourTurnHint}</p>
                </>
              )
            ) : null}
            <div className={learn.actions}>
              {listening ? (
                playing ? null : (
                  <button type="button" className={learn.action} onClick={() => hear(step)}>
                    {copy.learnPlayAgain}
                  </button>
                )
              ) : waiting ? null : (
                <button type="button" className={learn.action} onClick={sayAgain}>
                  {copy.learnAgain}
                </button>
              )}
              <button type="button" className={learn.action} onClick={() => goTo(index + 1)}>
                {copy.learnSkip}
              </button>
            </div>
          </div>
        </div>
      </div>

      <RecitationBar
        title={heading ?? ''}
        copy={copy}
        displayCopy={displayCopy}
        prefs={readerPrefs}
        onPrefs={display.updatePrefs}
        tool={listening ? null : { icon: 'sound', label: copy.toolHear ?? '', onClick: hearAgain }}
        switches={[
          {
            id: 'translation',
            label: copy.translationRow ?? '',
            on: copy.rowShown ?? '',
            off: copy.rowHidden ?? '',
            value: !prefs.hideTranslation,
            onChange: (show) => onHideTranslation(!show),
          },
        ]}
        place={{ n: place, total: before + countAyahs(passage) }}
        elapsedSeconds={run.elapsedSeconds}
        paused={listening ? !playing : waiting}
        error={run.error}
        pausedNote={null}
        onPause={listening ? audio.stop : run.pause}
        onContinue={listening ? () => hear(step) : yourTurn}
        onStop={() => {
          audio.stop();
          onFinish(learnt);
        }}
      />
    </div>
  );
}
