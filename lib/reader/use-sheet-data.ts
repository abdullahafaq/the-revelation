'use client';

import { useCallback, useEffect, useState } from 'react';

export type SheetData<T> = { status: 'loading' } | { status: 'error' } | { status: 'ok'; data: T };

/** Answers already fetched this visit, so stepping back a verse or a tab shows them at once. */
const answers = new Map<string, unknown>();
const MAX_ANSWERS = 60;

function remember(url: string, data: unknown): void {
  answers.set(url, data);
  if (answers.size > MAX_ANSWERS) {
    const oldest = answers.keys().next().value;
    if (oldest !== undefined) answers.delete(oldest);
  }
}

/** GETs one of the sheet's routes; `retry` asks again after an error. */
export function useSheetData<T>(
  url: string,
  isShape: (value: unknown) => value is T,
): { state: SheetData<T>; retry(): void } {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ url: string; data: SheetData<T> }>(() => {
    const known = answers.get(url);
    return { url, data: isShape(known) ? { status: 'ok', data: known } : { status: 'loading' } };
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: `attempt` re-runs the request after an error.
  useEffect(() => {
    const known = answers.get(url);
    if (isShape(known)) {
      setState({ url, data: { status: 'ok', data: known } });
      return;
    }
    setState({ url, data: { status: 'loading' } });
    const controller = new AbortController();
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        const body: unknown = response.ok ? await response.json() : null;
        if (!isShape(body)) throw new Error(`sheet ${response.status}`);
        remember(url, body);
        // A request that finished after the url moved on must not overwrite the newer state.
        if (controller.signal.aborted) return;
        setState({ url, data: { status: 'ok', data: body } });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ url, data: { status: 'error' } });
      });
    return () => controller.abort();
  }, [url, isShape, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  // Until the effect catches up with a new url, the old answer must not show under the new verse.
  return { state: state.url === url ? state.data : { status: 'loading' }, retry };
}
