'use client';

import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { Passage } from '@/lib/recite/passage';
import type { PracticeLog } from '@/lib/recite/practice-log';
import type { PractiseData } from '@/lib/recite/practise-types';
import { fill } from '@/lib/text/template';
import { PageChoice } from './PageChoice';
import styles from './PassageChooser.module.css';
import { SurahChoice } from './SurahChoice';

type By = 'surah' | 'juz' | 'page';

interface PassageChooserProps {
  data: PractiseData;
  log: PracticeLog;
  passage: Passage;
  /** A mushaf page to open on, from "Practise this page". */
  initialPage: number | null;
  onChoose(passage: Passage): void;
}

const same = (a: Passage, b: Passage) => JSON.stringify(a) === JSON.stringify(b);

/** Choose a passage by surah, by juz or by mushaf page. */
export function PassageChooser({ data, log, passage, initialPage, onChoose }: PassageChooserProps) {
  const { copy } = data;
  const [by, setBy] = useState<By>(initialPage === null ? 'surah' : 'page');

  return (
    <div>
      <SegmentedControl
        label={copy.chooseBy ?? ''}
        value={by}
        onChange={(value) => setBy(value as By)}
        options={[
          { value: 'surah', label: copy.bySurah ?? '' },
          { value: 'juz', label: copy.byJuz ?? '' },
          { value: 'page', label: copy.byPage ?? '' },
        ]}
      />
      <div className={styles.panel}>
        {by === 'surah' ? (
          <SurahChoice data={data} log={log} passage={passage} onChoose={onChoose} />
        ) : by === 'juz' ? (
          <ul className={styles.juzs}>
            {data.juzs.map((juz) => (
              <li key={juz.number}>
                <button
                  type="button"
                  className={styles.juz}
                  aria-pressed={same(juz.passage, passage)}
                  onClick={() => onChoose(juz.passage)}
                >
                  <span className={styles.juzNumber}>{fill(copy.juzName ?? '', { n: juz.number })}</span>
                  <span className={styles.juzName}>{juz.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <PageChoice data={data} initialPage={initialPage} onChoose={onChoose} />
        )}
      </div>
    </div>
  );
}
