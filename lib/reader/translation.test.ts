import { describe, expect, it } from 'vitest';
import { chosenTranslationId } from './translation.ts';

describe('chosenTranslationId', () => {
  const offered = [{ id: 20 }, { id: 85 }];

  it('keeps a saved translation the site offers', () => {
    expect(chosenTranslationId(offered, 85, 20)).toBe(85);
  });

  it('falls back to the default when nothing is saved', () => {
    expect(chosenTranslationId(offered, null, 20)).toBe(20);
  });

  it('falls back to the default for an id the site does not offer', () => {
    expect(chosenTranslationId(offered, 95, 20)).toBe(20);
  });
});
