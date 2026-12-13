'use client';

import { useEffect, useRef } from 'react';
import { ListenerPanel } from '@/components/recite/ListenerPanel';
import { Icon } from '@/components/ui/Icon';
import { fill } from '@/lib/text/template';
import styles from './PractiseHero.module.css';
import { usePractise } from './practise-context';

/** The page's title with Continue, the listener getting ready, or how the practice went. */
export function PractiseHero() {
  const p = usePractise();
  const { copy, result } = p;
  const headingRef = useRef<HTMLHeadingElement>(null);

  // A result replaces the screen the reciter was on, so a keyboard or screen reader starts at its title.
  useEffect(() => {
    if (result) headingRef.current?.focus({ preventScroll: true });
  }, [result]);

  if (p.phase !== 'idle') {
    return (
      <div className={styles.listener}>
        <h1 className="visually-hidden">{copy.title}</h1>
        <ListenerPanel
          phase={p.phase}
          error={p.error}
          copy={copy}
          level={p.level}
          startAria={copy.startAria ?? ''}
          idle={null}
          listening={null}
          onStart={p.start}
          onContinue={p.resume}
          onStop={p.stop}
          onDismiss={p.dismiss}
        />
      </div>
    );
  }

  return (
    <div className={styles.hero}>
      <p className={styles.eyebrow}>{result ? result.kicker : copy.eyebrow}</p>
      <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
        {result ? result.title : copy.title}
      </h1>
      {result ? null : <p className={styles.lead}>{copy.lead}</p>}
      {p.last && !result ? (
        <button type="button" className={styles.continue} onClick={p.last.start}>
          <Icon name="mic" size={16} />
          <span>{fill(copy.continueLast ?? '', { passage: p.last.label })}</span>
        </button>
      ) : null}
    </div>
  );
}
