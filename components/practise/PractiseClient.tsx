'use client';

import { useSearchParams } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AmbientStory } from '@/components/ambient/AmbientStory';
import type { DisplayCopy } from '@/components/recite/RecitationBar';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { useToast } from '@/components/ui/Toast';
import { useSurahStory } from '@/lib/reader/use-surah-story';
import { learnSteps } from '@/lib/recite/learn';
import {
  type AyahKey,
  ayahKey,
  ayahsOf,
  countAyahs,
  isValidPassage,
  type Passage,
  passageOfAyahs,
  pickTestStart,
  sliceAyahs,
} from '@/lib/recite/passage';
import { choiceOfPassage, type PassageChoice, passageOfChoice } from '@/lib/recite/passage-choice';
import { passageLabel } from '@/lib/recite/passage-label';
import {
  type PracticeLog,
  readPracticeLog,
  recordPracticeRun,
  versesToGoOver,
} from '@/lib/recite/practice-log';
import { type PractiseResult, resultBySurah } from '@/lib/recite/practise-result';
import {
  addPractiseDay,
  DEFAULT_PRACTISE_PREFS,
  type LastPractice,
  type PractiseDays,
  type PractiseMethod,
  type PractisePrefs,
  readLastPractice,
  readPractiseDays,
  readPractisePrefs,
  writeLastPractice,
  writePractisePrefs,
} from '@/lib/recite/practise-store';
import type { PractiseData } from '@/lib/recite/practise-types';
import { type PractiseTab, practiseTab, practiseTabHref } from '@/lib/recite/range';
import { usePagePassage } from '@/lib/recite/use-page-passage';
import { usePractiseRun } from '@/lib/recite/use-practise-run';
import { useListener } from '@/lib/recite/use-recitation-session';
import { fill } from '@/lib/text/template';
import { EndCard, EndPage } from './EndPage';
import { GettingReady } from './GettingReady';
import { LearnSession } from './LearnSession';
import { PassagePanel } from './PassagePanel';
import styles from './PractiseClient.module.css';
import { PractiseHome } from './PractiseHome';
import { PractiseProgress } from './PractiseProgress';
import { PractiseSession, type Prompt } from './PractiseSession';
import { PractiseSkeleton } from './PractiseSkeleton';
import { PractiseContext } from './practise-context';
import { StoryCard } from './StoryCard';

/** The surah chosen until the reader chooses: Al-Mulk, the one many people learn first. */
const FIRST_SURAH = 67;

const METHOD_OF: Partial<Record<PractiseTab, PractiseMethod>> = {
  learn: 'learn',
  recite: 'memory',
  test: 'test',
};

/** Where in the whole passage a session began, and whether Home should offer to pick it up again. */
interface Sitting {
  passage: Passage;
  whole: Passage;
  before: number;
  method: PractiseMethod;
  remembered: boolean;
}

type Screen =
  | { kind: 'browse' }
  | ({ kind: 'reciting'; prompt: Prompt } & Sitting)
  | ({ kind: 'learning' } & Sitting)
  | { kind: 'result'; result: PractiseResult; method: PractiseMethod; whole: Passage }
  | { kind: 'learnt'; passage: Passage; count: number };

interface PractiseClientProps {
  data: PractiseData;
  displayCopy: DisplayCopy;
  initialPassage: Passage | null;
  initialPage: number | null;
  /** The painted hero, rendered by the server around <PractiseHero />. */
  hero: ReactNode;
}

/** /recite/practise: five tabs, one job each, then the recitation and how it went. */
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

  const params = useSearchParams();
  const tab = practiseTab(Object.fromEntries(params));
  const method = METHOD_OF[tab] ?? 'memory';

  const [screen, setScreen] = useState<Screen>({ kind: 'browse' });
  const [choice, setChoice] = useState<PassageChoice>(() =>
    initialPage !== null
      ? { by: 'page', from: initialPage, to: initialPage }
      : ((initialPassage && choiceOfPassage(initialPassage, data)) ?? {
          by: 'surah',
          surah: FIRST_SURAH,
          from: 1,
          to: counts.get(FIRST_SURAH) ?? 1,
        }),
  );
  const pages = usePagePassage(choice.by === 'page' ? choice : null, surahs);
  const chosen = useMemo(() => passageOfChoice(choice, data), [choice, data]) ?? pages.passage;

  const [prefs, setPrefs] = useState<PractisePrefs>(DEFAULT_PRACTISE_PREFS);
  const [log, setLog] = useState<PracticeLog>({});
  const [last, setLast] = useState<LastPractice | null>(null);
  const [days, setDays] = useState<PractiseDays>({});
  /** This device's history is known: the server can't have it, so Home waits for it. */
  const [ready, setReady] = useState(false);
  const toGoOver = useMemo(() => versesToGoOver(log), [log]);
  const toGoOverKeys = useMemo(() => new Set<string>(toGoOver.map((v) => v.key)), [toGoOver]);
  const testStart = useRef<number | null>(null);
  const heardStep = useRef<() => void>(() => undefined);
  const { view } = useListener();

  useEffect(() => {
    setPrefs(readPractisePrefs());
    setLog(readPracticeLog());
    setDays(readPractiseDays());
    const saved = readLastPractice();
    if (saved && isValidPassage(saved.passage, (s) => counts.get(s))) setLast(saved);
    setReady(true);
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
  const goTo = (to: PractiseTab) => {
    if (to !== tab) window.history.pushState(null, '', practiseTabHref(to));
    setScreen({ kind: 'browse' });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };
  // Back from the end page shows the tab it goes back to, not the end page over it.
  const shownTab = useRef(tab);
  useEffect(() => {
    if (shownTab.current === tab) return;
    shownTab.current = tab;
    setScreen((was) => (was.kind === 'result' || was.kind === 'learnt' ? { kind: 'browse' } : was));
  }, [tab]);

  const remember = useCallback((next: LastPractice) => {
    writeLastPractice(next);
    setLast(next);
  }, []);
  const notePlace = (place: number) => {
    if ((screen.kind !== 'reciting' && screen.kind !== 'learning') || !screen.remembered) return;
    remember({ passage: screen.whole, method: screen.method, reached: place, done: false });
  };

  const finish = async () => {
    if (screen.kind !== 'reciting') return;
    const result = await run.stop();
    let next = log;
    for (const { surah, clean, slipKeys, detail } of resultBySurah(result)) {
      next = recordPracticeRun(surah, clean, undefined, undefined, slipKeys, detail);
    }
    setLog(next);
    if (result.finished > 0) setDays(addPractiseDay(result.finished));
    if (screen.remembered && result.ayahs.at(-1)?.outcome !== 'open') {
      remember({
        passage: screen.whole,
        method: screen.method,
        reached: countAyahs(screen.whole),
        done: true,
      });
    }
    open({ kind: 'result', result, method: screen.method, whole: screen.whole });
  };

  /** Every start below is called in the tap, and asks for the microphone first (D-125). */
  const recite = (passage: Passage, rest: Partial<Sitting> = {}) => {
    run.begin(passage);
    open({
      kind: 'reciting',
      prompt: { kind: 'visibility', mode: prefs.visibility },
      passage,
      whole: passage,
      before: 0,
      method: 'memory',
      remembered: false,
      ...rest,
    });
  };
  const test = (whole: Passage) => {
    const start = pickTestStart(whole, data.testAyahs, testStart.current);
    const question = sliceAyahs(whole, start, data.testAyahs);
    const [first] = question;
    if (!first) return;
    testStart.current = start;
    remember({ passage: whole, method: 'test', reached: 1, done: false });
    run.begin(question);
    open({
      kind: 'reciting',
      prompt: { kind: 'opening', surah: first.surah, ayah: first.fromAyah, words: data.testWordsShown },
      passage: question,
      whole,
      before: 0,
      method: 'test',
      remembered: false,
    });
  };
  const learn = (passage: Passage, whole: Passage, before: number) => {
    const firstSay = learnSteps(ayahsOf(passage).slice(0, 1)).find((step) => step.kind === 'say');
    if (!firstSay) return;
    run.begin(passageOfAyahs(firstSay.ayahs.map(ayahKey)));
    // The reciter goes first, so the microphone is released again at once: the tap has asked for it.
    run.pause();
    open({ kind: 'learning', passage, whole, before, method: 'learn', remembered: true });
  };
  /** Starts a passage, from its first verse or from the one reached last time. */
  const start = (way: PractiseMethod, whole: Passage, from = 1) => {
    if (way === 'test') return test(whole);
    const before = Math.min(from, countAyahs(whole)) - 1;
    const passage = before > 0 ? sliceAyahs(whole, before, countAyahs(whole) - before) : whole;
    remember({ passage: whole, method: way, reached: before + 1, done: false });
    if (way === 'learn') learn(passage, whole, before);
    else recite(passage, { whole, before, remembered: true });
  };

  const browse = () => {
    run.abandon();
    open({ kind: 'browse' });
  };
  const cancel = () => {
    void run.stop();
    open({ kind: 'browse' });
  };

  // The story opens only when tapped, and closing it leaves everything as it was.
  const { loading: storyLoading, shown: storyShown, open: loadStory, close: closeStory } = useSurahStory();
  const storyButton = useRef<HTMLElement | null>(null);
  const toast = useToast();
  const [announcement, setAnnouncement] = useState('');
  const story = {
    loading: storyLoading,
    open: (surah: number, button: HTMLElement) => {
      storyButton.current = button;
      setAnnouncement(fill(copy.storyLoading ?? '', { surah: nameOf(surah) ?? '' }));
      void loadStory(surah).then((went) => {
        if (went === 'dropped') return;
        setAnnouncement('');
        if (went === 'failed') toast({ message: copy.storyError ?? '' });
      });
    },
  };
  const leaveStory = () => {
    closeStory();
    requestAnimationFrame(() => storyButton.current?.focus({ preventScroll: true }));
  };
  const storyCard = (passage: Passage) => (
    <StoryCard copy={copy} surah={surahs.find((s) => s.number === passage[0]?.surah)} story={story} />
  );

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
        before={screen.before}
        prefs={prefs}
        onHideTranslation={(hideTranslation) => updatePrefs({ hideTranslation })}
        onPlace={notePlace}
        onFinish={(learnt: ReadonlySet<AyahKey>) => {
          run.abandon();
          const total = countAyahs(screen.passage);
          if (learnt.size > 0) setDays(addPractiseDay(learnt.size));
          if (learnt.size === total)
            remember({
              passage: screen.whole,
              method: 'learn',
              reached: countAyahs(screen.whole),
              done: true,
            });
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
        before={screen.before}
        prompt={screen.prompt}
        hideTranslation={prefs.hideTranslation}
        onHideTranslation={(hideTranslation) => updatePrefs({ hideTranslation })}
        onPlace={notePlace}
        onStop={() => void finish()}
      />
    );
  }

  const busy = run.phase !== 'idle';
  const openIn = (to: PractiseTab, passage: Passage) => {
    const next = choiceOfPassage(passage, data);
    if (next) setChoice(next);
    goTo(to);
  };

  const body = () => {
    if (busy) {
      return (
        <GettingReady
          data={data}
          run={run}
          downloading={view.kind === 'download'}
          onStart={() => {
            if (screen.kind === 'learning') learn(screen.passage, screen.whole, screen.before);
            else if (screen.kind === 'reciting') {
              run.begin(screen.passage);
            }
          }}
          onStop={cancel}
          onDismiss={browse}
        />
      );
    }
    if (screen.kind === 'result') {
      const { result, whole } = screen;
      return (
        <EndPage
          result={result}
          label={label(result.passage)}
          test={screen.method === 'test'}
          copy={copy}
          onPractise={(verses) => recite(passageOfAyahs(verses.map((v) => v.key)))}
          onAgain={() => (screen.method === 'test' ? test(whole) : recite(result.passage))}
          onChoose={browse}
          after={storyCard(result.passage)}
        />
      );
    }
    if (screen.kind === 'learnt') {
      const { passage, count } = screen;
      const total = countAyahs(passage);
      return (
        <EndCard
          kicker={label(passage)}
          title={
            (count === total
              ? copy.learnDoneTitle
              : count === 0
                ? copy.learnDoneNone
                : fill(copy.learnDoneSome ?? '', { n: count, total })) ?? ''
          }
          line={count === 0 ? copy.learnDoneNoneLine : undefined}
          action={{ label: copy.learnRecite ?? '', onClick: () => start('memory', passage) }}
          choose={{ label: copy.chooseAnother ?? '', onClick: browse }}
          after={storyCard(passage)}
        />
      );
    }
    if (tab === 'home') {
      if (!ready) return <PractiseSkeleton />;
      return (
        <PractiseHome
          data={data}
          nameOf={nameOf}
          last={last}
          toGoOver={toGoOver}
          days={days}
          story={story}
          onContinue={() => {
            if (last) start(last.method, last.passage, last.done ? 1 : last.reached);
          }}
          onStartAgain={() => {
            if (last) start(last.method, last.passage);
          }}
          onPractise={(key) => recite(passageOfAyahs([key]))}
          onTab={goTo}
          onBegin={(passage) => openIn('recite', passage)}
        />
      );
    }
    if (tab === 'progress') {
      if (!ready) return <PractiseSkeleton />;
      return (
        <PractiseProgress
          data={data}
          log={log}
          toGoOver={toGoOverKeys}
          onOpen={(passage) => openIn('recite', passage)}
          onBegin={() => goTo('recite')}
        />
      );
    }
    return (
      <PassagePanel
        method={method}
        data={data}
        nameOf={nameOf}
        log={log}
        toGoOver={toGoOverKeys}
        choice={choice}
        onChoose={setChoice}
        passage={chosen}
        pages={choice.by === 'page' ? pages : null}
        prefs={prefs}
        onPrefs={updatePrefs}
        story={story}
        onStart={() => start(method, chosen)}
      />
    );
  };

  return (
    <PractiseContext
      value={{
        copy,
        tab,
        onTab: goTo,
        bare: busy || screen.kind === 'result' || screen.kind === 'learnt',
      }}
    >
      {hero}
      <div className={`${styles.body} ${surahNameFont.variable}`}>{body()}</div>
      <span className="visually-hidden" aria-live="polite">
        {announcement}
      </span>
      {storyShown ? (
        <AmbientStory
          t={displayCopy}
          story={storyShown}
          startLabel={copy.storyBack ?? ''}
          onStart={leaveStory}
          onClose={leaveStory}
        />
      ) : null}
    </PractiseContext>
  );
}
