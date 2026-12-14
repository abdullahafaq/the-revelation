'use client';

import Link from 'next/link';
import { type FormEvent, useId, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import type { copyGroup } from '@/lib/content/copy';
import styles from './NewsletterForm.module.css';

type Copy = ReturnType<typeof copyGroup<'newsletter'>>;
type Problem = 'invalid' | 'busy' | 'failed';

const PROBLEM_OF: Record<number, Problem> = { 400: 'invalid', 429: 'busy' };

/** The footer's email signup: one field, one button, and the answer in the same place. */
export function NewsletterForm({ copy }: { copy: Copy }) {
  const id = useId();
  const [state, setState] = useState<'idle' | 'sending' | 'done' | Problem>('idle');
  const problem = state === 'invalid' || state === 'busy' || state === 'failed' ? state : undefined;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state === 'sending') return;
    const form = event.currentTarget;
    const field = form.elements.namedItem('email') as HTMLInputElement;
    const fail = (why: Problem) => {
      setState(why);
      field.focus();
    };
    if (!field.value.trim() || !field.checkValidity()) return fail('invalid');
    setState('sending');
    try {
      const response = await fetch('/api/newsletter', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (response.ok) setState('done');
      else fail(PROBLEM_OF[response.status] ?? 'failed');
    } catch {
      fail('failed');
    }
  };

  return (
    <div className={styles.signup}>
      <h2 className={styles.title}>{copy.title}</h2>
      <p className={styles.body}>{copy.body}</p>
      {state === 'done' ? null : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <div className={styles.field} data-problem={problem ? '' : undefined}>
            <label htmlFor={`${id}-email`} className={styles.hidden}>
              {copy.emailLabel}
            </label>
            <input
              id={`${id}-email`}
              className={styles.input}
              type="email"
              name="email"
              autoComplete="email"
              placeholder={copy.placeholder}
              required
              aria-invalid={problem === 'invalid' ? true : undefined}
              aria-describedby={`${id}-status`}
            />
            <Button type="submit" size="sm" className={styles.submit} loading={state === 'sending'}>
              {copy.submit}
            </Button>
          </div>
          <div className={styles.hidden} aria-hidden="true">
            <input name="website" aria-label={copy.leaveEmpty} tabIndex={-1} autoComplete="off" />
          </div>
        </form>
      )}
      <p id={`${id}-status`} role="status" className={styles.status} data-state={problem ?? state}>
        {state === 'done' ? (
          <>
            <Icon name="check" size={18} />
            {copy.done}
          </>
        ) : problem ? (
          copy[problem]
        ) : null}
      </p>
      {problem || state === 'done' ? null : (
        <p className={styles.note}>
          {copy.note}{' '}
          <Link href="/privacy#privacy-newsletter" className={styles.noteLink}>
            {copy.privacyLink}
          </Link>
        </p>
      )}
    </div>
  );
}
