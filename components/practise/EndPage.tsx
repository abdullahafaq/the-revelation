'use client';

import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useAccount } from '@/lib/account/AccountProvider';
import { useProgress } from '@/lib/progress/ProgressProvider';
import type { AyahResult, PractiseResult } from '@/lib/recite/practise-result';
import { formatDuration, reasonLong } from '@/lib/recite/summary';
import { useSurahVerses } from '@/lib/recite/use-surah-verses';
import { fill } from '@/lib/text/template';
import blocks from './blocks.module.css';
import styles from './EndPage.module.css';

/** A longer passage shows only the verses that need another look. */
const MAX_SHOWN = 14;

type Copy = Record<string, string>;

interface EndCardProps {
  kicker: string;
  title: string;
  line?: string | undefined;
  children?: ReactNode;
  action: { label: string; onClick(): void };
  choose: { label: string; onClick(): void };
  /** Under the card: the surah's story. */
  after: ReactNode;
}

/** The card every practice ends on: what happened in words, then one clear next step. */
export function EndCard({ kicker, title, line, children, action, choose, after }: EndCardProps) {
  // It replaces the screen the reciter was on, so a keyboard or screen reader starts at its title.
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <div className={styles.end}>
      <section className={`${blocks.card} ${styles.card}`}>
        <p className={blocks.kicker}>{kicker}</p>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          {title}
        </h1>
        {line ? <p className={blocks.muted}>{line}</p> : null}
        {children}
        <div className={styles.actions}>
          <button type="button" className={blocks.gold} onClick={action.onClick}>
            <Icon name="mic" size={18} />
            {action.label}
          </button>
          <button type="button" className={blocks.quiet} onClick={choose.onClick}>
            {choose.label}
          </button>
        </div>
      </section>
      {after}
    </div>
  );
}

interface EndPageProps {
  result: PractiseResult;
  label: string;
  test: boolean;
  copy: Copy;
  onPractise(verses: readonly AyahResult[]): void;
  onAgain(): void;
  onChoose(): void;
  after: ReactNode;
}

/** How a recitation went, verse by verse. Kind, with no score and nothing in red. */
export function EndPage({ result, label, test, copy, onPractise, onAgain, onChoose, after }: EndPageProps) {
  const { ayahs, slips } = result;
  const paused = ayahs.filter((a) => a.outcome === 'hesitated');
  const attention = ayahs.filter((a) => a.outcome === 'slip' || a.outcome === 'hesitated');
  const oneSurah = new Set(ayahs.map((a) => a.surah)).size === 1;
  const name = (a: AyahResult) => (oneSurah ? String(a.ayah) : a.key);
  const choose = { label: copy.chooseAnother ?? '', onClick: onChoose };
  const kicker = fill(copy.endKicker ?? '', {
    passage: label,
    time: formatDuration(result.elapsedSeconds, copy),
  });

  if (!result.heard && slips.length === 0) {
    return (
      <EndCard
        kicker={label}
        title={copy.endNothing ?? ''}
        line={copy.endNothingLine}
        action={{ label: copy.endTryAgain ?? '', onClick: onAgain }}
        choose={choose}
        after={null}
      />
    );
  }

  const again = { label: (test ? copy.testAgain : copy.practiseAgain) ?? '', onClick: onAgain };
  const toPractise = slips.length > 0 ? slips : paused;
  const [only] = toPractise;
  const action =
    toPractise.length === 0 || !only
      ? again
      : {
          label:
            toPractise.length === 1
              ? fill(copy.practiseVerse ?? '', { verse: name(only) })
              : fill(copy.practiseVerses ?? '', { n: toPractise.length }),
          onClick: () => onPractise(toPractise),
        };

  return (
    <EndCard
      kicker={kicker}
      title={endTitle(result, attention.length, copy)}
      line={endLine(result, paused, name, copy)}
      action={action}
      choose={choose}
      after={after}
    >
      <Verses shown={ayahs.length <= MAX_SHOWN ? ayahs : attention} name={name} copy={copy} />
      <SaveToQuranId result={result} copy={copy} />
    </EndCard>
  );
}

function endTitle(result: PractiseResult, attention: number, copy: Copy): string {
  const total = result.ayahs.length;
  if (result.clean === total) {
    return total === 1 ? (copy.endOneClean ?? '') : fill(copy.endAllClean ?? '', { n: total });
  }
  if (result.clean > 0) return fill(copy.endSomeClean ?? '', { n: result.clean, total });
  if (attention === 0) return copy.endNoVerse ?? '';
  return attention === 1 ? (copy.endToGoOverOne ?? '') : fill(copy.endToGoOver ?? '', { n: attention });
}

function endLine(
  { ayahs, slips, clean, finished }: PractiseResult,
  paused: readonly AyahResult[],
  name: (a: AyahResult) => string,
  copy: Copy,
): string {
  if (clean === ayahs.length) return copy.endAllCleanLine ?? '';
  const about = slips.map((a) =>
    a.errors.includes('skipped_passage')
      ? fill(copy.endSkippedLine ?? '', { verse: name(a) })
      : a.errors.length === 1
        ? fill(copy.endWordLineOne ?? '', { verse: name(a) })
        : fill(copy.endWordLineMany ?? '', { verse: name(a), n: a.errors.length }),
  );
  const [pause] = paused;
  const lines = [
    ...(about.length > 2 ? [fill(copy.endWordsLine ?? '', { n: about.length })] : about),
    ...(paused.length > 1
      ? [fill(copy.endPausedLines ?? '', { n: paused.length })]
      : pause
        ? [fill(copy.endPausedLine ?? '', { verse: name(pause) })]
        : []),
  ];
  if (lines.length > 0) return lines.join(' ');
  const reached = ayahs.filter((a) => a.outcome !== 'open').at(-1);
  return finished > 0 && reached
    ? fill(copy.endReachedLine ?? '', { verse: name(reached) })
    : (copy.endNoVerseLine ?? '');
}

const KINDS = [
  { outcome: 'clean', key: 'keyClean', aria: 'ariaClean' },
  { outcome: 'hesitated', key: 'keyPaused', aria: 'ariaPaused' },
  { outcome: 'slip', key: 'keyCheck', aria: 'ariaCheck' },
  { outcome: 'open', key: 'keyOpen', aria: 'ariaOpen' },
] as const;

function Verses({
  shown,
  name,
  copy,
}: {
  shown: readonly AyahResult[];
  name(a: AyahResult): string;
  copy: Copy;
}) {
  const [chosenKey, setChosenKey] = useState(
    () => (shown.find((a) => a.outcome === 'slip') ?? shown.find((a) => a.outcome === 'hesitated'))?.key,
  );
  if (shown.length === 0) return null;
  const chosen = shown.find((a) => a.key === chosenKey);
  return (
    <>
      <ul className={styles.verses} aria-label={copy.endVersesAria}>
        {shown.map((a) => (
          <li key={a.key}>
            <button
              type="button"
              className={styles.verse}
              data-outcome={a.outcome}
              data-long={name(a).length > 3 || undefined}
              aria-pressed={a === chosen}
              aria-label={fill(copy.endVerseAria ?? '', {
                verse: name(a),
                what: copy[KINDS.find((kind) => kind.outcome === a.outcome)?.aria ?? ''] ?? '',
              })}
              onClick={() => setChosenKey(a.key)}
            >
              {name(a)}
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.legend} aria-hidden="true">
        {KINDS.filter((kind) => shown.some((a) => a.outcome === kind.outcome)).map((kind) => (
          <span key={kind.key}>{copy[kind.key]}</span>
        ))}
      </p>
      {chosen ? <ChosenVerse key={chosen.key} ayah={chosen} name={name(chosen)} copy={copy} /> : null}
    </>
  );
}

/** One verse's plain reason, and its words when asked for, from Quran Foundation. */
function ChosenVerse({ ayah, name, copy }: { ayah: AyahResult; name: string; copy: Copy }) {
  const [open, setOpen] = useState(false);
  const { verses, status, retry } = useSurahVerses(open ? ayah.surah : null, ayah.ayah, ayah.ayah);
  const verse = verses.find((v) => v.key === ayah.key);
  return (
    <div className={styles.chosen}>
      <div className={styles.chosenHead}>
        <div role="status">
          <p className={styles.chosenName}>{fill(copy.endVerse ?? '', { verse: name })}</p>
          <p className={blocks.muted}>{reasonLong(ayah, copy)}</p>
        </div>
        <button
          type="button"
          className={`${blocks.quiet} ${blocks.small}`}
          aria-expanded={open}
          onClick={() => setOpen((was) => !was)}
        >
          {open ? copy.endHide : copy.endShow}
        </button>
      </div>
      {open ? (
        verse ? (
          <p lang="ar" dir="rtl" className={styles.arabic}>
            {verse.text}
          </p>
        ) : status === 'error' ? (
          <p className={styles.failed} role="alert">
            {copy.versesError}{' '}
            <button type="button" className={styles.link} onClick={retry}>
              {copy.errorRetry}
            </button>
          </p>
        ) : (
          <p className={styles.failed} role="status">
            {copy.versesLoading}
          </p>
        )
      ) : null}
    </div>
  );
}

/** Signed in: keeps the place reached and bookmarks the verses to check, on Quran ID. Only when asked. */
function SaveToQuranId({ result, copy }: { result: PractiseResult; copy: Copy }) {
  const { status } = useAccount();
  const progress = useProgress();
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const furthest = result.ayahs.filter((a) => a.outcome !== 'open').at(-1);
  if (status !== 'signed-in' || !furthest) return null;

  const save = async () => {
    setSaved('saving');
    try {
      await progress.saveSession({
        surah: furthest.surah,
        ayah: furthest.ayah,
        at: new Date().toISOString(),
      });
      for (const slip of result.slips) await progress.setBookmark(slip.key, true);
      setSaved('saved');
    } catch {
      setSaved('error');
    }
  };

  return (
    <p className={styles.save} role={saved === 'error' ? 'alert' : undefined}>
      {saved === 'error' ? copy.summarySaveFailed : null}
      <button
        type="button"
        className={styles.link}
        disabled={saved === 'saving' || saved === 'saved'}
        onClick={() => void save()}
      >
        {saved === 'saved' ? copy.summarySavedQuranId : copy.summarySaveQuranId}
      </button>
    </p>
  );
}
