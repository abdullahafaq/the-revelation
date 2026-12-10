/** History state on a dua opened from the list, so closing it can step back to the list it came from. */
const OPENED_HERE = 'duaOpenedFromList';

function url(hash: string): string {
  return window.location.pathname + window.location.search + hash;
}

/** `pushState` and `replaceState` fire no `hashchange`, and the page listens for it. */
function announce(): void {
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

/** Opens a dua's card from the list: a new history entry, so the browser's Back returns to the list. */
export function openDua(id: string): void {
  window.history.pushState({ [OPENED_HERE]: true }, '', url(`#${id}`));
  announce();
}

/**
 * Shows another dua in place of the open one ("Next dua"). It replaces the history entry, so one
 * step back still leads to the list however many duas were read.
 */
export function switchDua(id: string): void {
  window.history.replaceState(window.history.state, '', url(`#${id}`));
  announce();
}

/**
 * Back to the list. A dua opened from the list steps back to it, so the browser's Back never
 * reopens the dua just closed; one reached by a link (a feeling's, a pasted address) replaces its
 * entry instead, so closing it never leaves /duas.
 */
export function closeDua(): void {
  if (window.history.state?.[OPENED_HERE] === true) {
    window.history.back();
    return;
  }
  window.history.replaceState(null, '', url(''));
  announce();
}
