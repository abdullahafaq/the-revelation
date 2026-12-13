import { describe, expect, it } from 'vitest';
import type { ChapterAudio } from '../qf/types.ts';
import { adjacentVerse, ayahStopMs, locate, seekMs } from './timing.ts';

const w = (position: number, fromMs: number, toMs: number) => ({ position, fromMs, toMs });

const audio: ChapterAudio = {
  url: 'https://example.test/a.mp3',
  durationMs: 9000,
  hasWordTimings: false,
  timingsMatchFile: true,
  verses: [
    { key: '68:1', fromMs: 1000, toMs: 3000, words: [w(1, 1000, 1800), w(2, 2000, 3000)] },
    { key: '68:2', fromMs: 3000, toMs: 5000, words: [] },
    { key: '68:3', fromMs: 5200, toMs: 8000, words: [w(1, 5200, 6000), w(2, 6000, 7000), w(3, 7000, 8000)] },
  ],
};

describe('ayahStopMs', () => {
  const at = (first: [number, number], nextWordFrom: number): ChapterAudio => ({
    ...audio,
    verses: [
      { key: '1:1', fromMs: 0, toMs: 3000, words: [w(1, 0, 1000), w(2, ...first)] },
      { key: '1:2', fromMs: 3000, toMs: 6000, words: [w(1, nextWordFrom, 6000)] },
    ],
  });

  it('stops before the next ayah’s first word when that begins ahead of the edge', () => {
    expect(ayahStopMs(at([1000, 2850], 2920), '1:1')).toBe(2920);
  });

  it('never stops before the last word has ended', () => {
    expect(ayahStopMs(at([1000, 2950], 2700), '1:1')).toBe(2950);
  });

  it('uses the ayah’s own end when the next word starts later, or there are no words', () => {
    expect(ayahStopMs(at([1000, 2800], 3100), '1:1')).toBe(3000);
    expect(ayahStopMs(audio, '68:2')).toBe(5000);
    expect(ayahStopMs(audio, '68:3')).toBe(8000);
    expect(ayahStopMs(audio, '9:9')).toBeNull();
  });
});

describe('locate', () => {
  it('is null before the first verse', () => {
    expect(locate(audio, 500)).toBeNull();
  });

  it('finds the word inside its range', () => {
    expect(locate(audio, 2500)).toEqual({ verseKey: '68:1', word: 2 });
    expect(locate(audio, 6000)).toEqual({ verseKey: '68:3', word: 2 });
  });

  it('lights the first word during a verse lead-in, and null only for a verse with no words', () => {
    const leadIn: ChapterAudio = {
      ...audio,
      verses: [
        { key: '1:1', fromMs: 0, toMs: 3000, words: [w(1, 500, 1500), w(2, 1500, 3000)] },
        ...audio.verses,
      ],
    };
    expect(locate(leadIn, 200)).toEqual({ verseKey: '1:1', word: 1 });
    expect(locate(audio, 4000)).toEqual({ verseKey: '68:2', word: null });
  });

  it('keeps the previous word lit in a word gap', () => {
    expect(locate(audio, 1900)).toEqual({ verseKey: '68:1', word: 1 });
  });

  it('keeps the previous verse in a verse gap', () => {
    expect(locate(audio, 5100)).toEqual({ verseKey: '68:2', word: null });
  });

  it('gives word null for a verse with no segments while neighbours get words', () => {
    expect(locate(audio, 4000)).toEqual({ verseKey: '68:2', word: null });
    expect(locate(audio, 2999)).toEqual({ verseKey: '68:1', word: 2 });
    expect(locate(audio, 5300)).toEqual({ verseKey: '68:3', word: 1 });
  });

  it('gives the last verse and last word at or after the end', () => {
    expect(locate(audio, 8000)).toEqual({ verseKey: '68:3', word: 3 });
    expect(locate(audio, 99999)).toEqual({ verseKey: '68:3', word: 3 });
  });

  it('is null for audio with no verses', () => {
    expect(locate({ ...audio, verses: [] }, 100)).toBeNull();
  });
});

describe('seekMs', () => {
  it('returns the verse start', () => {
    expect(seekMs(audio, '68:3')).toBe(5200);
  });

  it('is null for an unknown key', () => {
    expect(seekMs(audio, '68:99')).toBeNull();
  });
});

describe('adjacentVerse', () => {
  it('steps forwards and backwards', () => {
    expect(adjacentVerse(audio, '68:2', 1)).toBe('68:3');
    expect(adjacentVerse(audio, '68:2', -1)).toBe('68:1');
  });

  it('is null past either end or for an unknown key', () => {
    expect(adjacentVerse(audio, '68:3', 1)).toBeNull();
    expect(adjacentVerse(audio, '68:1', -1)).toBeNull();
    expect(adjacentVerse(audio, '1:1', 1)).toBeNull();
  });
});
