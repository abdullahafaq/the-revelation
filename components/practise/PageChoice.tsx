'use client';

import { useEffect, useRef, useState } from 'react';
import { MUSHAF_PAGES } from '@/lib/recite/mushaf-lines';
import { fetchPageBounds } from '@/lib/recite/page-bounds';
import { type Passage, passageBetween } from '@/lib/recite/passage';
import { passageLabel } from '@/lib/recite/passage-label';
import type { PractiseData } from '@/lib/recite/practise-types';
import { NumberField } from './NumberField';
import styles from './PageChoice.module.css';

interface PageChoiceProps {
  data: PractiseData;
  initialPage: number | null;
  onChoose(passage: Passage): void;
}

/** One mushaf page or a run of them. Which ayahs they hold comes from Quran Foundation's page data. */
export function PageChoice({ data, initialPage, onChoose }: PageChoiceProps) {
  const { copy, surahs } = data;
  const [from, setFrom] = useState(initialPage ?? 1);
  const [to, setTo] = useState(initialPage ?? 1);
  const [found, setFound] = useState<{ status: 'loading' | 'ready' | 'error'; passage: Passage }>({
    status: 'loading',
    passage: [],
  });
  const [attempt, setAttempt] = useState(0);
  const choose = useRef(onChoose);
  choose.current = onChoose;

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` asks again after a failure.
  useEffect(() => {
    let live = true;
    setFound((was) => ({ ...was, status: 'loading' }));
    // A short wait, so holding + through twenty pages asks for one page and not twenty.
    const timer = window.setTimeout(() => {
      Promise.all([fetchPageBounds(from), fetchPageBounds(to)]).then(
        ([first, last]) => {
          if (!live) return;
          const counts = new Map(surahs.map((s) => [s.number, s.versesCount]));
          const passage = passageBetween(first.from, last.to, (s) => counts.get(s));
          setFound({ status: 'ready', passage });
          choose.current(passage);
        },
        () => {
          if (live) setFound({ status: 'error', passage: [] });
        },
      );
    }, 250);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [from, to, attempt, surahs]);

  const names = new Map(surahs.map((s) => [s.number, s.name]));
  return (
    <div className={styles.choice}>
      <div className={styles.fields}>
        <NumberField
          label={copy.pageFrom ?? ''}
          value={from}
          min={1}
          max={MUSHAF_PAGES}
          onChange={(page) => {
            setFrom(page);
            setTo((was) => Math.max(was, page));
          }}
        />
        <NumberField label={copy.pageTo ?? ''} value={to} min={from} max={MUSHAF_PAGES} onChange={setTo} />
      </div>
      <p className={styles.found} role="status">
        {found.status === 'loading'
          ? copy.pageLoading
          : found.status === 'error'
            ? copy.pageError
            : passageLabel(found.passage, (s) => names.get(s), copy)}
        {found.status === 'error' ? (
          <button type="button" className={styles.retry} onClick={() => setAttempt((n) => n + 1)}>
            {copy.errorRetry}
          </button>
        ) : null}
      </p>
      <p className={styles.hint}>{copy.pageHint}</p>
    </div>
  );
}
