/** One read of a card's data, as the card shows it. */
export type Part<T> = { status: 'loading' } | { status: 'error' } | { status: 'ready'; value: T };

/**
 * Runs one read and reports it as a `Part`: loading at once, then ready or error. Each card's read
 * runs on its own, so one that fails (a Quran ID hiccup) leaves the others showing. Returns a
 * cancel that silences a read whose answer is no longer wanted.
 */
export function loadPart<T>(read: () => Promise<T>, report: (part: Part<T>) => void): () => void {
  let current = true;
  report({ status: 'loading' });
  let pending: Promise<T>;
  try {
    pending = read();
  } catch (error) {
    pending = Promise.reject(error);
  }
  pending.then(
    (value) => {
      if (current) report({ status: 'ready', value });
    },
    () => {
      if (current) report({ status: 'error' });
    },
  );
  return () => {
    current = false;
  };
}
