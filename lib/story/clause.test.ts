import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { StoryPart } from '../content/schemas.ts';
import { getStoryParts } from '../content/story.ts';
import type { Verse } from '../qf/types.ts';
import { buildStoryData } from './build-data.ts';
import type { StoryAyah } from './types.ts';

// QF's real 5:3 with the Saheeh translation, recorded once through the dev server's API.
const recorded: Verse = JSON.parse(
  readFileSync(new URL('./__fixtures__/verse-5-3.json', import.meta.url), 'utf8'),
);
const real = getStoryParts().find((p) => p.keyAyah === '5:3') as StoryPart;

function endingAyah(patch: Partial<StoryPart> = {}, verse: Verse = recorded): StoryAyah {
  const data = buildStoryData({
    parts: [{ ...real, ...patch }],
    stage: [{ part: real.part, pos: '', stepPos: '', stepScale: 1, mobilePos: '', mark: 632 }],
    chapters: [],
    stories: [],
    qf: [],
    // The part's other steps may cite other ayahs; any verse serves them, the test reads only the ending.
    ayahs: new Map([
      ...real.steps.flatMap((step) =>
        'verses' in step && step.verses ? [[step.verses, [verse]] as const] : [],
      ),
      ['5:3', [verse]],
    ]),
    order: [],
    images: () => ({ src: '/a.webp', width: 1, height: 1, alt: 'a' }),
    reciters: { defaultId: 1, shownIds: [1] },
  });
  const last = data.parts[0]?.screens.at(-1);
  if (last?.kind !== 'final') throw new Error('expected the final screen');
  return last.ayah;
}

describe('the ending’s clause of 5:3, against the recorded QF verse', () => {
  it('matches: cuts the words to the range and the translation to one sentence', () => {
    const range = real.keyAyahWords;
    const ayah = endingAyah();
    expect(ayah.clause?.cut).toBe(true);
    expect(ayah.verses[0]?.words).toHaveLength((range?.to ?? 0) - (range?.from ?? 0) + 1);
    expect(ayah.verses[0]?.words[0]?.position).toBe(range?.from);
    expect(ayah.translation).not.toMatch(/[.!?]$/);
    expect(ayah.translation.length).toBeLessThan(recorded.translation.length / 2);
  });

  it('strips footnote markup from the sentence, even markup with its own full stop', () => {
    const marked = {
      ...recorded,
      translation: recorded.translation.replace(
        'as religion.',
        'as religion<sup foot_note="1">1. See the note.</sup>.',
      ),
    };
    const ayah = endingAyah({}, marked);
    expect(ayah.clause?.cut).toBe(true);
    expect(ayah.translation).toBe(endingAyah().translation);
    expect(ayah.translation).not.toMatch(/[<>]|note/);
  });
});

describe('when the clause cannot be matched', () => {
  it('falls back to the whole verse, the clause only marked, if the sentences differ', () => {
    const ayah = endingAyah({ keyAyahSentence: { index: 3, of: 4 } });
    expect(ayah.clause?.cut).toBe(false);
    expect(ayah.translation).toBe(recorded.translation);
    expect(ayah.verses[0]?.words).toHaveLength(recorded.words.length);
    expect(ayah.clause?.fromWord).toBe(real.keyAyahWords?.from);
  });

  it('falls back to the whole verse, unmarked, if the word range is outside the verse', () => {
    const ayah = endingAyah({ keyAyahWords: { from: 40, to: 500 } });
    expect(ayah.clause).toBeNull();
    expect(ayah.verses[0]?.words).toHaveLength(recorded.words.length);
  });
});
