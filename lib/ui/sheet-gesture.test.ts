import { describe, expect, it } from 'vitest';
import { shouldDismissSheet } from './sheet-gesture.ts';

describe('shouldDismissSheet', () => {
  it('stays open for a small slow drag', () => {
    expect(shouldDismissSheet({ offset: 40, velocity: 50, height: 600 })).toBe(false);
  });

  it('closes once dragged past a quarter of the height', () => {
    expect(shouldDismissSheet({ offset: 150, velocity: 0, height: 600 })).toBe(true);
    expect(shouldDismissSheet({ offset: 149, velocity: 0, height: 600 })).toBe(false);
  });

  it('closes on a fast downward flick even after a short drag', () => {
    expect(shouldDismissSheet({ offset: 20, velocity: 800, height: 600 })).toBe(true);
  });

  it('never closes on an upward drag or upward flick', () => {
    expect(shouldDismissSheet({ offset: -100, velocity: -900, height: 600 })).toBe(false);
    expect(shouldDismissSheet({ offset: 0, velocity: 900, height: 600 })).toBe(false);
  });

  it('does not close on distance alone when the height is unknown', () => {
    expect(shouldDismissSheet({ offset: 300, velocity: 0, height: 0 })).toBe(false);
  });
});
