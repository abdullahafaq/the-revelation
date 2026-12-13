'use client';

import Link from 'next/link';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { DownloadNotice } from '@/components/recite/ListenerOrb';
import type { DisplayCopy } from '@/components/recite/RecitationBar';
import { WaitReel } from '@/components/recite/WaitReel';
import { Icon } from '@/components/ui/Icon';
import { learnSteps } from '@/lib/recite/learn';
import { warmListenerCode } from '@/lib/recite/listener';
import {
  type AyahKey,
  ayahKey,
  ayahsOf,
  countAyahs,
  isValidPassage,
  mushafHref,
  type Passage,
  passageOfAyahs,
  pickTestStart,
  sliceAyahs,
} from '@/lib/recite/passage';
import { passageLabel } from '@/lib/recite/passage-label';
import {
  outstandingSlips,
  type PracticeLog,
  readPracticeLog,
  recordPracticeRun,
} from '@/lib/recite/practice-log';
import { type PractiseResult, resultBySurah } from '@/lib/recite/practise-result';
import {
  DEFAULT_PRACTISE_PREFS,
  type PractisePrefs,
  readLastPassage,
  readPractisePrefs,
  writeLastPassage,
  writePractisePrefs,
} from '@/lib/recite/practise-store';
import type { PractiseData } from '@/lib/recite/practise-types';
import { usePractiseRun } from '@/lib/recite/use-practise-run';
import { useListener } from '@/lib/recite/use-recitation-session';
import { fill } from '@/lib/text/template';
import { LearnSession } from './LearnSession';
import { MethodChoice } from './MethodChoice';
import { PassageChooser } from './PassageChooser';
import styles from './PractiseClient.module.css';
import { PractiseSession, type Prompt } from './PractiseSession';
import { PractiseSummary } from './PractiseSummary';
import { PractiseContext } from './practise-context';

/** The surah chosen until the reader chooses: Al-Mulk, the one many people learn first. */
const FIRST_SURAH = 67;

type Screen =
  | { kind: 'home' }
  | { kind: 'reciting'; passage: Passage; prompt: Prompt; test: boolean }
  | { kind: 'learning'; passage: Passage }
  | { kind: 'result'; result: PractiseResult; test: boolean }
  | { kind: 'learnt'; passage: Passage; count: number };

interface PractiseClientProps {
  data: PractiseData;
  displayCopy: DisplayCopy;
  initialPassage: Passage | null;
  initialPage: number | null;
  /** The painted hero, rendered by the server around <PractiseHero />. */
  hero: ReactNode;
}

/** /recite/practise: choose a passage and a way to practise it, recite, and see how it went. */
export function PractiseClient({
  data,
  displayCopy,
  initialPassage,
  initialPage,
  hero,
}: PractiseClientProps) {
  const { copy, surahs } = data;
  const { counts, nameOf } = useMemo(() => {
    const names = new Map(surahs.map((s) => [s.number, s.name]));
    return {
      counts: new Map(surahs.map((s) => [s.number, s.versesCount])),
      nameOf: (surah: number) => names.get(surah),
    };
  }, [surahs]);
  const label = (passage: Passage) => passageLabel(passage, nameOf, copy);

  const [screen, setScreen] = useState<Screen>({ kind: 'home' });
  const [chosen, setChosen] = useState<Passage>(
    () => initialPassage ?? [{ surah: FIRST_SURAH, fromAyah: 1, toAyah: counts.get(FIRST_SURAH) ?? 1 }],
  );
  const [prefs, setPrefs] = useState<PractisePrefs>(DEFAULT_PRACTISE_PREFS);
  const [log, setLog] = useState<PracticeLog>({});
  const [last, setLast] = useState<Passage | null>(null);
  const testStart = useRef<number | null>(null);
  const heardStep = useRef<() => void>(() => undefined);
  const { view } = useListener();

  // This device's history and choices, after hydration: the server can't know them.
  useEffect(() => {
    setPrefs(readPractisePrefs());
    setLog(readPracticeLog());
    const saved = readLastPassage();
    if (saved && isValidPassage(saved, (s) => counts.get(s))) setLast(saved);
  }, [counts]);

  const updatePrefs = (patch: Partial<PractisePrefs>) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    writePractisePrefs(next);
  };

  const run = usePractiseRun({
    onDone: () => {
      if (screen.kind === 'learning') heardStep.current();
      else void finish();
    },
  });

  const open = (next: Screen) => {
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const finish = async () => {
    if (screen.kind !== 'reciting') return;
    const result = await run.stop();
    let next = log;
    for (const { surah, clean, slipKeys, cleanKeys } of resultBySurah(result)) {
      next = recordPracticeRun(surah, clean, undefined, undefined, slipKeys, cleanKeys);
    }
    setLog(next);
    open({ kind: 'result', result, test: screen.test });
  };

  /** Every start below is called in the tap, and asks for the microphone first (D-125). */
  const recite = (passage: Passage, prompt: Prompt, test = false) => {
    run.begin(passage);
    open({ kind: 'reciting', passage, prompt, test });
  };
  const remember = (passage: Passage) => {
    writeLastPassage(passage);
    setLast(passage);
    setChosen(passage);
  };
  const reciteFromMemory = (passage: Passage) => {
    recite(passage, {
      kind: 'visibility',
      mode: prefs.method === 'memory' ? prefs.visibility : DEFAULT_PRACTISE_PREFS.visibility,
    });
  };
  const test = (passage: Passage) => {
    const start = pickTestStart(passage, data.testAyahs, testStart.current);
    const question = sliceAyahs(passage, start, data.testAyahs);
    const [first] = question;
    if (!first) return;
    testStart.current = start;
    recite(
      question,
      { kind: 'opening', surah: first.surah, ayah: first.fromAyah, words: data.testWordsShown },
      true,
    );
  };
  const learn = (passage: Passage) => {
    const firstSay = learnSteps(ayahsOf(passage).slice(0, 1)).find((step) => step.kind === 'say');
    if (!firstSay) return;
    run.begin(passageOfAyahs(firstSay.ayahs.map(ayahKey)));
    // The reciter goes first, so the microphone is released again at once: the tap has asked for it.
    run.pause();
    open({ kind: 'learning', passage });
  };

  const start = (passage: Passage = chosen) => {
    remember(passage);
    if (prefs.method === 'learn') learn(passage);
    else if (prefs.method === 'test') test(passage);
    else reciteFromMemory(passage);
  };
  const home = () => {
    run.abandon();
    open({ kind: 'home' });
  };
  const cancel = () => {
    void run.stop();
    open({ kind: 'home' });
  };

  // Keyboard: Space pauses and continues, Escape stops.
  const keys = useRef<(event: KeyboardEvent) => void>(() => undefined);
  keys.current = (event) => {
    const live = run.phase === 'listening' || run.phase === 'paused' || run.phase === 'loading';
    if (!live || screen.kind === 'learning') return;
    const tag = event.target instanceof HTMLElement ? event.target.tagName : '';
    if (event.key === 'Escape') {
      event.preventDefault();
      if (run.phase === 'loading') cancel();
      else void finish();
    } else if (event.key === ' ' && !['INPUT', 'BUTTON', 'A'].includes(tag)) {
      event.preventDefault();
      if (run.phase === 'listening') run.pause();
      else if (run.phase === 'paused') run.resume();
    }
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => keys.current(event);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (screen.kind === 'learning' && run.phase !== 'error') {
    return (
      <LearnSession
        data={data}
        displayCopy={displayCopy}
        run={run}
        heard={heardStep}
        passage={screen.passage}
        prefs={prefs}
        onHideTranslation={(hideTranslation) => updatePrefs({ hideTranslation })}
        onFinish={(learnt: ReadonlySet<AyahKey>) => {
          run.abandon();
          open({ kind: 'learnt', passage: screen.passage, count: learnt.size });
        }}
      />
    );
  }
  if (screen.kind === 'reciting' && (run.phase === 'listening' || run.phase === 'paused')) {
    return (
      <PractiseSession
        data={data}
        displayCopy={displayCopy}
        run={run}
        passage={screen.passage}
        prompt={screen.prompt}
        hideTranslation={prefs.hideTranslation}
        onHideTranslation={(hideTranslation) => updatePrefs({ hideTranslation })}
        onStop={() => void finish()}
      />
    );
  }

  const slips = outstandingSlips(log);
  const [firstAyah] = ayahsOf(chosen.slice(0, 1));
  const busy = run.phase !== 'idle';

  const outcome = (): { kicker: string; title: string } | null => {
    if (screen.kind === 'learnt') {
      const total = countAyahs(screen.passage);
      return {
        kicker: fill(copy.resultKicker ?? '', { passage: label(screen.passage) }),
        title:
          (screen.count === total ? copy.learnDoneTitle : undefined) ??
          fill(copy.learnDoneSome ?? '', { n: screen.count, total }),
      };
    }
    if (screen.kind !== 'result') return null;
    const { result } = screen;
    const total = result.ayahs.length;
    return {
      kicker: fill(copy.resultKicker ?? '', { passage: label(result.passage) }),
      title:
        (result.finished === 0 && result.slips.length === 0
          ? copy.resultNothing
          : result.clean === total
            ? copy.resultClean
            : undefined) ?? fill(copy.resultOutcome ?? '', { n: result.clean, total }),
    };
  };

  return (
    <PractiseContext
      value={{
        copy,
        phase: run.phase,
        error: run.error,
        level: run.level,
        result: outcome(),
        last: last && screen.kind === 'home' ? { label: label(last), start: () => start(last) } : null,
        start: () => start(),
        resume: run.resume,
        stop: cancel,
        dismiss: home,
      }}
    >
      {hero}
      <div className={styles.body}>
        {busy ? (
          view.kind === 'download' && data.waitItems.length > 0 ? (
            <WaitReel items={data.waitItems} copy={data.waitCopy} />
          ) : null
        ) : screen.kind === 'result' ? (
          <PractiseSummary
            result={screen.result}
            nameOf={nameOf}
            copy={copy}
            againLabel={(screen.test ? copy.anotherTest : copy.practiseAgain) ?? ''}
            onSlips={() => reciteFromMemory(passageOfAyahs(screen.result.slips.map((slip) => slip.key)))}
            onAgain={() => (screen.test ? test(chosen) : reciteFromMemory(screen.result.passage))}
            onChoose={home}
          />
        ) : screen.kind === 'learnt' ? (
          <div className={styles.learnt}>
            <button
              type="button"
              className={styles.start}
              onPointerEnter={warmListenerCode}
              onClick={() => recite(screen.passage, { kind: 'visibility', mode: 'hide' })}
            >
              <Icon name="mic" size={17} />
              {copy.methodMemory}
            </button>
            <button type="button" className={styles.quiet} onClick={home}>
              {copy.chooseAnother}
            </button>
          </div>
        ) : (
          <>
            {slips.length > 0 ? (
              <section className={styles.slips} aria-labelledby="practise-slips">
                <div>
                  <h2 id="practise-slips" className={styles.heading}>
                    {copy.slipsTitle}
                  </h2>
                  <p className={styles.line}>
                    {slips.length === 1 ? copy.slipsOne : fill(copy.slipsMany ?? '', { n: slips.length })}
                  </p>
                </div>
                <button
                  type="button"
                  className={styles.slipsStart}
                  onPointerEnter={warmListenerCode}
                  onClick={() => reciteFromMemory(passageOfAyahs(slips))}
                >
                  {copy.slipsAction}
                </button>
              </section>
            ) : null}

            <section aria-labelledby="practise-choose">
              <h2 id="practise-choose" className={styles.heading}>
                {copy.chooseTitle}
              </h2>
              <PassageChooser
                data={data}
                log={log}
                passage={chosen}
                initialPage={initialPage}
                onChoose={setChosen}
              />
              {firstAyah ? (
                <Link href={mushafHref(firstAyah)} className={styles.toMushaf}>
                  {fill(copy.passageInMushaf ?? '', { passage: label(chosen) })}
                  <Icon name="arrow" size={16} />
                </Link>
              ) : null}
            </section>

            <section aria-labelledby="practise-quick">
              <h2 id="practise-quick" className={styles.heading}>
                {copy.quickTitle}
              </h2>
              <div className={styles.quick}>
                {data.quickSets.map((set) => (
                  <button
                    key={set.id}
                    type="button"
                    className={styles.set}
                    aria-pressed={JSON.stringify(set.passage) === JSON.stringify(chosen)}
                    onClick={() => setChosen(set.passage)}
                  >
                    <span className={styles.setTitle}>{set.title}</span>
                    <span className={styles.setLine}>{label(set.passage)}</span>
                  </button>
                ))}
              </div>
            </section>

            <section aria-labelledby="practise-how">
              <h2 id="practise-how" className={styles.heading}>
                {copy.howTitle}
              </h2>
              <MethodChoice copy={copy} testAyahs={data.testAyahs} prefs={prefs} onChange={updatePrefs} />
            </section>

            <div className={styles.bar}>
              <div className={styles.summary}>
                <p className={styles.chosen}>{label(chosen)}</p>
                <DownloadNotice
                  copy={copy}
                  className={styles.notice ?? ''}
                  otherwise={
                    countAyahs(chosen) === 1
                      ? copy.verseCountOne
                      : fill(copy.verseCount ?? '', { n: countAyahs(chosen) })
                  }
                />
              </div>
              <button
                type="button"
                className={styles.start}
                disabled={chosen.length === 0}
                onPointerEnter={warmListenerCode}
                onFocus={warmListenerCode}
                onClick={() => start()}
              >
                <Icon name="mic" size={17} />
                {copy.startLabel}
              </button>
            </div>
          </>
        )}
      </div>
    </PractiseContext>
  );
}
