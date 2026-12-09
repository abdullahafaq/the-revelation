/** Which stop's card is up: a pinned one, a hovered one, and whether the up-next card was closed. */
export interface CardState {
  pinned: number | null;
  hovered: number | null;
  /** The up-next card was closed; it stays closed until the current stop leaves the middle of the view. */
  upClosed: boolean;
}

/** Where the up-next card stands: the current stop, and whether it's in the middle of the view. */
interface UpNext {
  current: number | null;
  upNext: boolean;
}

export type CardAction =
  | ({ type: 'toggle'; id: number } & UpNext)
  | ({ type: 'close' } & UpNext)
  | { type: 'hover'; id: number | null }
  | { type: 'follow'; id: number }
  | { type: 'upLeft' };

export const CARD_CLOSED: CardState = { pinned: null, hovered: null, upClosed: false };

/** The stop whose card shows: a pinned card, else a hovered one, else the up-next one. */
export function openCard(s: CardState, { current, upNext }: UpNext): number | null {
  return s.pinned ?? s.hovered ?? (upNext && !s.upClosed ? current : null);
}

/**
 * Owner answer 4: click, Enter or Space pins a stop's card (again closes it), hover only previews,
 * Escape closes. Closing dismisses the up-next card only when the current stop's card is the one
 * showing, so closing another card (or nothing) never hides it.
 */
export function stopCardReducer(s: CardState, a: CardAction): CardState {
  switch (a.type) {
    case 'toggle':
      if (s.pinned === a.id) return stopCardReducer(s, { ...a, type: 'close' });
      return { ...s, pinned: a.id, hovered: null };
    case 'close': {
      // The card being closed is the current stop's: don't let it come straight back as up-next.
      const closingCurrent = a.upNext && a.current !== null && openCard(s, a) === a.current;
      return { pinned: null, hovered: null, upClosed: s.upClosed || closingCurrent };
    }
    case 'hover':
      return s.hovered === a.id ? s : { ...s, hovered: a.id };
    case 'follow':
      return s.pinned === null ? s : { ...s, pinned: a.id };
    case 'upLeft':
      return s.upClosed ? { ...s, upClosed: false } : s;
  }
}
