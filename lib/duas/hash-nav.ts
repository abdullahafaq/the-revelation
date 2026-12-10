/** Opens a dua's card: a new history entry with the id as the fragment, so the browser's Back returns to the list. */
export function openDua(id: string): void {
  window.location.hash = id;
}

/**
 * Back to the list without leaving a bare `#` in the address. `pushState` fires no `hashchange`, so
 * the page, which listens for it, is told here.
 */
export function closeDua(): void {
  window.history.pushState(null, '', window.location.pathname + window.location.search);
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
