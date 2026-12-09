import { describe, expect, it } from 'vitest';
import { CARD_CLOSED, openCard, stopCardReducer } from './stop-card.ts';

const at = (current: number, upNext: boolean) => ({ current, upNext });

describe('openCard', () => {
  it('shows a pinned card, else a hovered one, else the up-next one', () => {
    expect(openCard({ ...CARD_CLOSED, pinned: 5, hovered: 6 }, at(9, true))).toBe(5);
    expect(openCard({ ...CARD_CLOSED, hovered: 6 }, at(9, true))).toBe(6);
    expect(openCard(CARD_CLOSED, at(9, true))).toBe(9);
    expect(openCard(CARD_CLOSED, at(9, false))).toBeNull();
  });
});

describe('stopCardReducer', () => {
  it('pins a card, and closes it on a second toggle', () => {
    const pinned = stopCardReducer(CARD_CLOSED, { type: 'toggle', id: 5, ...at(9, true) });
    expect(openCard(pinned, at(9, true))).toBe(5);
    const closed = stopCardReducer(pinned, { type: 'toggle', id: 5, ...at(9, true) });
    expect(closed.pinned).toBeNull();
    expect(openCard(closed, at(9, true))).toBe(9);
  });

  it('dismisses the up-next card when it is the one showing', () => {
    const s = stopCardReducer(CARD_CLOSED, { type: 'close', ...at(9, true) });
    expect(openCard(s, at(9, true))).toBeNull();
  });

  it('keeps the up-next card when another card was closed', () => {
    const pinned = stopCardReducer(CARD_CLOSED, { type: 'toggle', id: 5, ...at(9, true) });
    const s = stopCardReducer(pinned, { type: 'close', ...at(9, true) });
    expect(openCard(s, at(9, true))).toBe(9);
  });

  it("doesn't bring the current stop's card straight back after closing it", () => {
    const pinned = stopCardReducer(CARD_CLOSED, { type: 'toggle', id: 9, ...at(9, true) });
    const again = stopCardReducer(pinned, { type: 'toggle', id: 9, ...at(9, true) });
    expect(openCard(again, at(9, true))).toBeNull();
  });

  it('keeps the up-next card when nothing was showing', () => {
    const s = stopCardReducer(CARD_CLOSED, { type: 'close', ...at(9, false) });
    expect(openCard(s, at(9, true))).toBe(9);
  });

  it('brings the up-next card back once the current stop has left the middle of the view', () => {
    const dismissed = stopCardReducer(CARD_CLOSED, { type: 'close', ...at(9, true) });
    const left = stopCardReducer(dismissed, { type: 'upLeft' });
    expect(openCard(left, at(9, true))).toBe(9);
  });

  it('moves a pinned card with the focus, and leaves no card pinned otherwise', () => {
    const pinned = stopCardReducer(CARD_CLOSED, { type: 'toggle', id: 5, ...at(9, true) });
    expect(stopCardReducer(pinned, { type: 'follow', id: 6 }).pinned).toBe(6);
    expect(stopCardReducer(CARD_CLOSED, { type: 'follow', id: 6 }).pinned).toBeNull();
  });

  it('previews on hover and lets go', () => {
    const h = stopCardReducer(CARD_CLOSED, { type: 'hover', id: 7 });
    expect(openCard(h, at(9, false))).toBe(7);
    expect(openCard(stopCardReducer(h, { type: 'hover', id: null }), at(9, false))).toBeNull();
  });
});
