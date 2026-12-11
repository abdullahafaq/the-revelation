import { describe, expect, it } from 'vitest';
import { hasKnownStory } from './surahs.ts';

const moment = (known: boolean) => ({
  place: 'p',
  year: 'y',
  stage: 's',
  happening: 'h',
  known,
  highlight: '1:1',
  listen: ['l'],
  prompt: 'q',
});

describe('hasKnownStory', () => {
  it('tags a surah only when its occasion of revelation is known', () => {
    expect(hasKnownStory({ moment: moment(true) })).toBe(true);
    expect(hasKnownStory({ moment: moment(false) })).toBe(false);
    expect(hasKnownStory({})).toBe(false);
    expect(hasKnownStory(null)).toBe(false);
  });
});
