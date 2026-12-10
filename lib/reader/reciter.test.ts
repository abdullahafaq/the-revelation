import { describe, expect, it } from 'vitest';
import { chosenReciterId } from './reciter.ts';

const shown = [{ id: 7 }, { id: 3 }, { id: 9 }];

describe('chosenReciterId', () => {
  it('is the saved reciter while it is still shown', () => {
    expect(chosenReciterId(shown, 9, 7)).toBe(9);
  });

  it('is the default with nothing saved', () => {
    expect(chosenReciterId(shown, null, 7)).toBe(7);
  });

  it('is the default when the saved reciter is no longer shown', () => {
    expect(chosenReciterId(shown, 42, 7)).toBe(7);
  });
});
