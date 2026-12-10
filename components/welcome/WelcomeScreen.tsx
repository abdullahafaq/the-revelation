'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type MouseEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { surahNameFont } from '@/components/ui/surah-name-font';
import { useAccount } from '@/lib/account/AccountProvider';
import type { JourneyMode } from '@/lib/journey/layout-types';
import { markCoachTip } from '@/lib/onboarding/coach-tip';
import { welcomeLead } from '@/lib/onboarding/lead';
import { welcomeShortcut } from '@/lib/onboarding/shortcuts';
import { setWelcomed } from '@/lib/onboarding/welcomed';
import { useProgress } from '@/lib/progress/ProgressProvider';
import { StartRow, type StartThumb } from './StartRow';
import styles from './WelcomeScreen.module.css';

export interface WelcomeStart {
  id: string;
  href: string;
  title: string;
  sub: string;
  starts: string;
  /** QF's Arabic surah name, or null for Explore and when QF is down. */
  arabic: string | null;
  recommended: boolean;
  /** The road order this start sets; null leaves the reader's prefs alone. */
  order: JourneyMode | null;
  /** The surah it opens, which shows the one-time coach tip there; null for none. */
  surah: number | null;
  thumb: StartThumb;
}

export interface WelcomeScreenProps {
  logo: ReactNode;
  heading: string;
  /** The heading's second half, set in italic. */
  emphasis: string;
  lead: string;
  leadRamadan: string;
  question: string;
  startsAria: string;
  recommended: string;
  starts: readonly WelcomeStart[];
  /** Null when sign-in is off (site.json → signIn). The button is Quran Foundation's own artwork. */
  signIn: {
    label: string;
    href: string;
    note: string;
    button: { src: string; width: number; height: number };
  } | null;
  privacy: { label: string; href: string };
  skip: { label: string; href: string };
  footnote: string;
}

/** Long enough to see the gold edge on the chosen card, short enough to feel instant (Doherty). */
const CHOSEN_MIN_MS = 120;
const CHOSEN_MAX_MS = 150;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function localStorageOrNull(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isPlainClick(event: MouseEvent<HTMLAnchorElement>): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

/** /welcome: one question, three starts; every way out marks this device as welcomed (D-101, D-102). */
export function WelcomeScreen(props: WelcomeScreenProps) {
  const router = useRouter();
  const store = useProgress();
  const { status } = useAccount();
  const [chosen, setChosen] = useState<string | null>(null);
  const [ramadan, setRamadan] = useState(false);
  // Marks the page once its handlers are live; until then the starts are plain links (tests wait on it).
  const [ready, setReady] = useState(false);
  const leaving = useRef(false);
  const { starts, skip } = props;

  // Read in the browser, so the page stays one static, cached entry (Today's previews work the same way).
  useEffect(() => {
    setRamadan(welcomeLead(new Date(), window.location.search) === 'ramadan');
    setReady(true);
  }, []);

  // Coming Back from the reader shows this page again (a kept client page re-runs its effects; the
  // back-forward cache fires pageshow); either way it should be ready to choose again.
  useEffect(() => {
    const onShow = () => {
      leaving.current = false;
      setChosen(null);
    };
    onShow();
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  /** What every exit through a start does, whether or not we navigate ourselves. */
  const remember = useCallback(
    (start: WelcomeStart): Promise<unknown> => {
      setWelcomed(localStorageOrNull());
      if (start.surah !== null) markCoachTip(start.surah);
      return start.order === null ? Promise.resolve() : store.setPrefs({ roadOrder: start.order });
    },
    [store],
  );

  const go = useCallback(
    async (start: WelcomeStart) => {
      if (leaving.current) return;
      leaving.current = true;
      setChosen(start.id);
      const saved = remember(start).catch(() => undefined);
      // The pref is local and quick; a slow Quran ID write finishes in the background.
      await Promise.race([Promise.all([saved, wait(CHOSEN_MIN_MS)]), wait(CHOSEN_MAX_MS)]);
      router.push(start.href);
    },
    [remember, router],
  );

  const leave = useCallback(() => setWelcomed(localStorageOrNull()), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const shortcut = welcomeShortcut(event, starts.length);
      if (!shortcut) return;
      event.preventDefault();
      if (shortcut.kind === 'skip') {
        if (leaving.current) return;
        leaving.current = true;
        leave();
        router.push(skip.href);
        return;
      }
      const start = starts[shortcut.index];
      if (start) void go(start);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [starts, skip.href, go, leave, router]);

  const signedIn = status === 'signed-in';

  return (
    <div className={`${styles.screen} ${surahNameFont.variable}`} data-ready={ready || undefined}>
      <header className={styles.top}>{props.logo}</header>

      <div className={styles.main}>
        <div className={styles.intro}>
          <h1 className={styles.heading}>
            {props.heading} <em className={styles.emphasis}>{props.emphasis}</em>
          </h1>
          <p className={styles.lead} data-lead={ramadan ? 'ramadan' : 'normal'}>
            {ramadan ? props.leadRamadan : props.lead}
          </p>
        </div>

        <section className={styles.choose} aria-labelledby="welcome-question">
          <h2 id="welcome-question" className={styles.question}>
            {props.question}
          </h2>
          <ul className={styles.starts} aria-label={props.startsAria}>
            {starts.map((start, i) => (
              <StartRow
                key={start.id}
                href={start.href}
                title={start.title}
                sub={start.sub}
                starts={start.starts}
                arabic={start.arabic}
                recommended={start.recommended ? props.recommended : null}
                thumb={start.thumb}
                position={i + 1}
                chosen={chosen === start.id}
                onChoose={(event) => {
                  if (!isPlainClick(event)) {
                    // A new tab: the choice still counts on this device, and this page stays as it is.
                    void remember(start).catch(() => undefined);
                    return;
                  }
                  event.preventDefault();
                  void go(start);
                }}
              />
            ))}
          </ul>
        </section>

        <div className={styles.quiet}>
          <div className={styles.quietRow}>
            {props.signIn ? (
              // Sign-in is an API route that redirects to Quran ID, so a plain link. The artwork is
              // Quran Foundation's button, used as supplied (never redrawn, recoloured or outlined).
              <a
                href={props.signIn.href}
                className={styles.quranId}
                data-off={signedIn || undefined}
                onClick={leave}
              >
                {/* biome-ignore lint/performance/noImgElement: Quran Foundation's button SVG, served as supplied from public/images/brand. */}
                <img
                  src={props.signIn.button.src}
                  width={props.signIn.button.width}
                  height={props.signIn.button.height}
                  alt={props.signIn.label}
                  className={styles.quranIdArt}
                />
              </a>
            ) : null}
            <Link href={skip.href} className={styles.skip} onClick={leave} aria-keyshortcuts="S">
              {skip.label}
            </Link>
          </div>
          {props.signIn ? (
            <p className={styles.note} data-off={signedIn || undefined}>
              {props.signIn.note}{' '}
              <Link href={props.privacy.href} className={styles.privacy}>
                {props.privacy.label}
              </Link>
            </p>
          ) : null}
          <p className={styles.footnote}>{props.footnote}</p>
        </div>
      </div>
    </div>
  );
}
