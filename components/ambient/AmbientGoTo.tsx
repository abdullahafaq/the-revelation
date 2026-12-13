'use client';

import { type Ref, useEffect, useRef, useState } from 'react';
import type { ReaderCopy } from '@/lib/reader/types';
import { fill } from '@/lib/text/template';
import { useFocusReturn } from '@/lib/ui/use-focus-return';
import styles from './AmbientGoTo.module.css';

interface AmbientGoToProps {
  id: string;
  t: ReaderCopy['surah'];
  ayah: number;
  total: number;
  onGo(ayah: number): void;
  panelRef: Ref<HTMLElement>;
}

/** Choose an ayah by sliding or by its number; nothing moves until Go, so the recitation isn't jolted. */
export function AmbientGoTo({ id, t, ayah, total, onGo, panelRef }: AmbientGoToProps) {
  // Text, so the field can be empty while a number is being typed.
  const [draft, setDraft] = useState(String(ayah));
  const n = Number(draft);
  const valid = /^\d+$/.test(draft) && n >= 1 && n <= total;
  // The slider, not the number: focusing a field would raise a phone's keyboard over both.
  const slider = useRef<HTMLInputElement>(null);
  useFocusReturn();
  useEffect(() => slider.current?.focus({ preventScroll: true }), []);
  return (
    <section ref={panelRef} id={id} aria-label={t.ambientGoToTitle} className={styles.panel}>
      <form
        className={styles.form}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (valid) onGo(n);
        }}
      >
        <input
          ref={slider}
          type="range"
          className={styles.slider}
          aria-label={t.ambientGoToTitle}
          aria-valuetext={fill(t.ambientPositionAria, { n: valid ? n : ayah, total })}
          min={1}
          max={total}
          value={valid ? n : ayah}
          onChange={(event) => setDraft(event.target.value)}
        />
        <div className={styles.row}>
          <label className={styles.field}>
            <span>{t.ambientGoToField}</span>
            <input
              type="text"
              inputMode="numeric"
              className={styles.number}
              value={draft}
              maxLength={3}
              aria-invalid={!valid}
              aria-describedby={`${id}-of`}
              onFocus={(event) => event.target.select()}
              onChange={(event) => setDraft(event.target.value.trim())}
            />
            <span id={`${id}-of`}>{fill(t.ambientGoToOf, { total })}</span>
          </label>
          <button type="submit" className={styles.go} aria-disabled={!valid}>
            {t.ambientGoToAction}
          </button>
        </div>
      </form>
    </section>
  );
}
