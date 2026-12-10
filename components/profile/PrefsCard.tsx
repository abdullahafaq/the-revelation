'use client';

import { type CSSProperties, type ReactNode, useId } from 'react';
import { ErrorState } from '@/components/ui/ErrorState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePrefs } from '@/lib/profile/use-prefs';
import { PREF_LIMITS } from '@/lib/progress/local-store';
import type { ReaderPrefs } from '@/lib/progress/types';
import type { Reciter } from '@/lib/qf/types';
import { chosenReciterId } from '@/lib/reader/reciter';
import { fill } from '@/lib/text/template';
import styles from './PrefsCard.module.css';

export interface PrefsCardCopy {
  translation: string;
  translationValue: string;
  reciter: string;
  arabicSize: string;
  arabicSizeValue: string;
  translationSize: string;
  translationSizeValue: string;
  wordByWord: string;
  wordByWordSub: string;
  readingTheme: string;
  readingThemeSub: string;
  themeIvory: string;
  themeNight: string;
}

interface PrefsCardProps {
  copy: PrefsCardCopy;
  reciters: Reciter[];
  defaultReciterId: number;
  /** QF's bismillah, shown at the chosen Arabic size. */
  arabicSample: string;
  /** The reading goal row, which sits between the sizes and the switches as on the board. */
  goal: ReactNode;
  loadingLabel: string;
  error: { title: string; body: string; retry: string };
}

interface RowsProps {
  copy: PrefsCardCopy;
  prefs: ReaderPrefs;
  update(patch: Partial<ReaderPrefs>): void;
}

function SizeRow({
  label,
  size,
  valueText,
  limits,
  onChange,
  children,
}: {
  label: string;
  size: number;
  /** "34 px": shown beside the label and read out as the slider's value. */
  valueText: string;
  limits: { min: number; max: number; step: number };
  onChange(size: number): void;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className={styles.size}>
      <label htmlFor={id} className={styles.sizeLabel}>
        {label}
        <span className={styles.sizeValue}>{valueText}</span>
      </label>
      <input
        id={id}
        type="range"
        min={limits.min}
        max={limits.max}
        step={limits.step}
        value={size}
        aria-valuetext={valueText}
        onChange={(event) => onChange(Number(event.target.value))}
        className={styles.range}
      />
      {children}
    </div>
  );
}

function SizeRows({
  copy,
  prefs,
  update,
  reciters,
  defaultReciterId,
  arabicSample,
}: RowsProps & Pick<PrefsCardProps, 'reciters' | 'defaultReciterId' | 'arabicSample'>) {
  const sampleSize = { '--sample-size': `${prefs.arabicSize}px` } as CSSProperties;
  return (
    <>
      <label className={styles.row}>
        <span className={styles.label}>{copy.reciter}</span>
        <select
          className={styles.select}
          value={chosenReciterId(reciters, prefs.reciterId, defaultReciterId)}
          onChange={(event) => update({ reciterId: Number(event.target.value) })}
        >
          {reciters.map((reciter) => (
            <option key={reciter.id} value={reciter.id}>
              {reciter.name}
            </option>
          ))}
        </select>
      </label>
      <SizeRow
        label={copy.arabicSize}
        size={prefs.arabicSize}
        valueText={fill(copy.arabicSizeValue, { n: prefs.arabicSize })}
        limits={PREF_LIMITS.arabicSize}
        onChange={(arabicSize) => update({ arabicSize })}
      >
        <p lang="ar" dir="rtl" aria-hidden="true" className={styles.sample} style={sampleSize}>
          {arabicSample}
        </p>
      </SizeRow>
      <SizeRow
        label={copy.translationSize}
        size={prefs.translationSize}
        valueText={fill(copy.translationSizeValue, { n: prefs.translationSize })}
        limits={PREF_LIMITS.translationSize}
        onChange={(translationSize) => update({ translationSize })}
      />
    </>
  );
}

function ChoiceRows({ copy, prefs, update }: RowsProps) {
  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={prefs.wordByWord}
        className={styles.switch}
        onClick={() => update({ wordByWord: !prefs.wordByWord })}
      >
        <span className={styles.text}>
          <span className={styles.label}>{copy.wordByWord}</span>
          <span className={styles.sub}>{copy.wordByWordSub}</span>
        </span>
        <span className={styles.track} aria-hidden="true">
          <span className={styles.knob} />
        </span>
      </button>
      <div className={styles.row}>
        <span className={styles.text}>
          <span className={styles.label}>{copy.readingTheme}</span>
          <span className={styles.sub}>{copy.readingThemeSub}</span>
        </span>
        <SegmentedControl
          size="row"
          label={copy.readingTheme}
          value={prefs.theme}
          onChange={(theme) => update({ theme: theme === 'night' ? 'night' : 'ivory' })}
          options={[
            { value: 'ivory', label: copy.themeIvory },
            { value: 'night', label: copy.themeNight },
          ]}
        />
      </div>
    </>
  );
}

/** A row's label with a shimmer where its control will be, while the settings are read. */
function GhostRow({ label, sub, wide }: { label: string; sub?: string; wide?: boolean }) {
  return (
    <div className={styles.row} aria-hidden="true">
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        {sub ? <span className={styles.sub}>{sub}</span> : null}
      </span>
      <Skeleton shape="pill" className={wide ? styles.ghostWide : styles.ghost} />
    </div>
  );
}

/**
 * Profile board §11's settings card: the reader's own settings, read and saved the way the reader's
 * Aa panel does, with the reading goal between the sizes and the switches.
 */
export function PrefsCard({
  copy,
  reciters,
  defaultReciterId,
  arabicSample,
  goal,
  loadingLabel,
  error,
}: PrefsCardProps) {
  const { state, retry, update } = usePrefs();

  return (
    <div className={styles.card}>
      <div className={styles.row}>
        <span className={styles.label}>{copy.translation}</span>
        <span className={styles.value}>{copy.translationValue}</span>
      </div>
      {state.status === 'ready' ? (
        <SizeRows
          copy={copy}
          prefs={state.prefs}
          update={update}
          reciters={reciters}
          defaultReciterId={defaultReciterId}
          arabicSample={arabicSample}
        />
      ) : state.status === 'error' ? (
        <div className={styles.error}>
          <ErrorState title={error.title} body={error.body} retryLabel={error.retry} onRetry={retry} />
        </div>
      ) : (
        <div className={styles.loading} role="status" aria-busy="true">
          <span className="visually-hidden">{loadingLabel}</span>
          <GhostRow label={copy.reciter} wide />
          <GhostRow label={copy.arabicSize} wide />
          <GhostRow label={copy.translationSize} wide />
        </div>
      )}
      {goal}
      {state.status === 'ready' ? (
        <ChoiceRows copy={copy} prefs={state.prefs} update={update} />
      ) : state.status === 'loading' ? (
        <>
          <GhostRow label={copy.wordByWord} sub={copy.wordByWordSub} />
          <GhostRow label={copy.readingTheme} sub={copy.readingThemeSub} wide />
        </>
      ) : null}
    </div>
  );
}
