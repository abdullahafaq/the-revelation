import { describe, expect, it } from 'vitest';
import { revealScroll } from './reveal-scroll.ts';

describe('revealScroll', () => {
  const view = { scroll: 0, width: 300 };

  it('leaves the row alone when the item is already in view', () => {
    expect(revealScroll(view, { start: 10, end: 120 })).toBeNull();
    expect(revealScroll(view, { start: 0, end: 300 })).toBeNull();
  });

  it('scrolls just far enough to show an item past the right edge', () => {
    expect(revealScroll(view, { start: 280, end: 380 })).toBe(80);
  });

  it('scrolls back to show an item before the left edge', () => {
    expect(revealScroll({ scroll: 200, width: 300 }, { start: 120, end: 220 })).toBe(120);
  });

  it('shows the start of an item wider than the row', () => {
    expect(revealScroll(view, { start: 350, end: 800 })).toBe(350);
  });
});
