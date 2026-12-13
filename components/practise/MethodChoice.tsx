'use client';

import { useId } from 'react';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { PractiseMethod, PractisePrefs } from '@/lib/recite/practise-store';
import { fill } from '@/lib/text/template';
import styles from './MethodChoice.module.css';

interface MethodChoiceProps {
  copy: Record<string, string>;
  testAyahs: number;
  prefs: PractisePrefs;
  onChange(patch: Partial<PractisePrefs>): void;
}

/** From memory, Learn or Test me, with the one setting each of the first two has. */
export function MethodChoice({ copy, testAyahs, prefs, onChange }: MethodChoiceProps) {
  const name = useId();
  const methods: { id: PractiseMethod; title: string; line: string }[] = [
    { id: 'memory', title: copy.methodMemory ?? '', line: copy.methodMemorySub ?? '' },
    { id: 'learn', title: copy.methodLearn ?? '', line: copy.methodLearnSub ?? '' },
    { id: 'test', title: copy.methodTest ?? '', line: fill(copy.methodTestSub ?? '', { n: testAyahs }) },
  ];

  return (
    <div>
      <fieldset className={styles.methods}>
        <legend className="visually-hidden">{copy.howTitle}</legend>
        {methods.map((method) => (
          <label key={method.id} className={styles.method}>
            <input
              type="radio"
              name={name}
              className={styles.radio}
              checked={prefs.method === method.id}
              onChange={() => onChange({ method: method.id })}
            />
            <span className={styles.title}>{method.title}</span>
            <span className={styles.line}>{method.line}</span>
          </label>
        ))}
      </fieldset>

      {prefs.method === 'memory' ? (
        <div className={styles.setting}>
          <p className={styles.label}>{copy.visibilityLabel}</p>
          <SegmentedControl
            label={copy.visibilityLabel ?? ''}
            size="toolbar"
            fill
            value={prefs.visibility}
            onChange={(value) => onChange({ visibility: value as PractisePrefs['visibility'] })}
            options={[
              { value: 'hide', label: copy.visHideAll ?? '', shortLabel: copy.visHideShort ?? '' },
              { value: 'first', label: copy.visFirstWord ?? '' },
              { value: 'show', label: copy.visShowAll ?? '', shortLabel: copy.visShowShort ?? '' },
            ]}
          />
        </div>
      ) : prefs.method === 'learn' ? (
        <div className={styles.setting}>
          <p className={styles.label}>{copy.repeatsLabel}</p>
          <SegmentedControl
            label={copy.repeatsLabel ?? ''}
            size="toolbar"
            fill
            value={String(prefs.repeats)}
            onChange={(value) => onChange({ repeats: Number(value) as PractisePrefs['repeats'] })}
            options={[
              { value: '1', label: copy.repeatOnce ?? '' },
              { value: '3', label: fill(copy.repeatTimes ?? '', { n: 3 }) },
              { value: '5', label: fill(copy.repeatTimes ?? '', { n: 5 }) },
            ]}
          />
        </div>
      ) : null}
    </div>
  );
}
