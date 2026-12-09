// Stops count as coming into view this far before they reach the view's sides (the board's 40 px).
const AHEAD = '0px 40px 0px 40px';

/**
 * The board's watchStops: every stop outside `view` waits hidden (`data-fade="pre"`) and fades in
 * (`data-fade="in"`) the first time it comes into view. Returns a function that stops watching.
 */
export function watchStops(stops: Iterable<HTMLElement>, view: HTMLElement): () => void {
  if (typeof IntersectionObserver === 'undefined') return () => {};
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue;
        entry.target.dataset.fade = 'in';
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: AHEAD },
  );
  const v = view.getBoundingClientRect();
  for (const el of stops) {
    const r = el.getBoundingClientRect();
    if (r.left < v.right && r.right > v.left && r.top < v.bottom && r.bottom > v.top) continue;
    el.dataset.fade = 'pre';
    observer.observe(el);
  }
  return () => observer.disconnect();
}
