'use client';

import { useMemo, useState } from 'react';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { Passage } from '@/lib/recite/passage';
import { type PracticeLog, passageProgress } from '@/lib/recite/practice-log';
import type { PractiseData } from '@/lib/recite/practise-types';
import { fill } from '@/lib/text/template';
import blocks from './blocks.module.css';
import styles from './PractiseProgress.module.css';

interface PractiseProgressProps {
  data: PractiseData;
  log: PracticeLog;
  toGoOver: ReadonlySet<string>;
  onOpen(passage: Passage): void;
  onBegin(): void;
}

/** How far the reader has come, from this device's own practice log. A row opens its surah in Recite. */
export function PractiseProgress({ data, log, toGoOver, onOpen, onBegin }: PractiseProgressProps) {
  const { copy, surahs, juzs } = data;
  const [by, setBy] = useState<'surah' | 'juz'>('surah');

  const { bySurah, byJuz } = useMemo(() => {
    const begun = (row: { progress: { clean: number; toGoOver: number } }) =>
      row.progress.clean + row.progress.toGoOver > 0;
    return {
      bySurah: surahs
        .map((s) => {
          const passage = [{ surah: s.number, fromAyah: 1, toAyah: s.versesCount }];
          return { n: s.number, name: s.name, passage, progress: passageProgress(log, toGoOver, passage) };
        })
        .filter(begun),
      byJuz: juzs
        .map(({ number, name, passage }) => ({
          n: number,
          name,
          passage,
          progress: passageProgress(log, toGoOver, passage),
        }))
        .filter(begun),
    };
  }, [juzs, log, surahs, toGoOver]);

  if (bySurah.length === 0) {
    return (
      <section className={`${blocks.card} ${styles.none}`}>
        <p className={blocks.heading}>{copy.progressNone}</p>
        <button type="button" className={blocks.gold} onClick={onBegin}>
          {copy.progressNoneAction}
        </button>
      </section>
    );
  }

  const clean = bySurah.reduce((sum, row) => sum + row.progress.clean, 0);
  const complete = bySurah.filter((row) => row.progress.clean === row.progress.total).length;
  const numbers = [
    { value: clean, one: copy.progressCleanLabelOne, many: copy.progressCleanLabel },
    { value: complete, one: copy.progressDoneLabelOne, many: copy.progressDoneLabel },
    { value: toGoOver.size, one: copy.progressOverLabelOne, many: copy.progressOverLabel },
  ];

  return (
    <>
      <dl className={styles.numbers}>
        {numbers.map(({ value, one, many }) => (
          <div key={many} className={`${blocks.card} ${styles.number}`}>
            <dt>{value === 1 ? one : many}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <section className={`${blocks.card} ${styles.list}`} aria-labelledby="practise-yours">
        <div className={styles.head}>
          <h2 id="practise-yours" className={blocks.heading}>
            {by === 'surah' ? copy.progressSurahs : copy.progressJuz}
          </h2>
          <div className={styles.by}>
            <SegmentedControl
              label={copy.progressBy ?? ''}
              fill
              value={by}
              onChange={(value) => setBy(value as 'surah' | 'juz')}
              options={[
                { value: 'surah', label: copy.progressBySurah ?? '' },
                { value: 'juz', label: copy.progressByJuz ?? '' },
              ]}
            />
          </div>
        </div>
        <ul className={styles.grid}>
          {(by === 'surah' ? bySurah : byJuz).map(({ n, name, passage, progress }) => {
            const share = (100 * progress.clean) / progress.total;
            const over = progress.toGoOver;
            return (
              <li key={n}>
                <button type="button" className={styles.item} onClick={() => onOpen(passage)}>
                  <span className={styles.row}>
                    <span className={styles.n}>{n}</span>
                    <span className={styles.name}>
                      {by === 'juz' ? fill(copy.juzName ?? '', { n }) : name}
                    </span>
                    <span className={styles.state} data-over={over > 0 || undefined}>
                      {over > 0
                        ? fill(copy.labelOver ?? '', { n: over })
                        : share === 100
                          ? copy.progressComplete
                          : fill(copy.progressPercent ?? '', { n: Math.max(1, Math.floor(share)) })}
                    </span>
                  </span>
                  <span className={blocks.meter}>
                    <span style={{ width: `${share}%` }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <p className={`${blocks.muted} ${styles.device}`}>{copy.progressDevice}</p>
      </section>
    </>
  );
}
