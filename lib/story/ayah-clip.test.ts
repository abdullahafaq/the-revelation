import { describe, expect, it, vi } from 'vitest';
import type { ChapterAudio, Verse } from '../qf/types.ts';
import { type ClipState, createAyahClip, type MediaLike } from './ayah-clip.ts';
import type { StoryAyah } from './types.ts';

const RECITER = 7;

function verse(key: string): Verse {
  return {
    key,
    number: Number(key.split(':')[1]),
    text: '',
    words: [],
    translation: '',
    page: 1,
    juz: 1,
    hizb: 1,
    sajdah: false,
  };
}

function passage(keys: string[]): StoryAyah {
  return { key: keys.join('|'), ref: '', verses: keys.map(verse), translation: '', clause: null };
}

/** Each verse of surah 2 lasts ten seconds: 2:n runs from (n - 1)·10 s to n·10 s. */
function chapter(surah: number): ChapterAudio {
  return {
    url: `https://cdn.test/${surah}.mp3`,
    durationMs: 300_000,
    verses: Array.from({ length: 30 }, (_, i) => ({
      key: `${surah}:${i + 1}`,
      fromMs: i * 10_000,
      toMs: (i + 1) * 10_000,
      words: [],
    })),
    hasWordTimings: false,
    timingsMatchFile: true,
  };
}

class FakeMedia implements MediaLike {
  src = '';
  currentTime = 0;
  ended = false;
  paused = true;
  play = vi.fn(async () => {
    this.paused = false;
  });
  pause = vi.fn(() => {
    this.paused = true;
  });
}

function deferred<T>() {
  let resolve: (value: T) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup(
  load: (reciterId: number, surah: number) => Promise<ChapterAudio> = async (_r, s) => chapter(s),
) {
  const media = new FakeMedia();
  const states: ClipState[] = [];
  const onError = vi.fn();
  const loader = vi.fn(load);
  const clip = createAyahClip({ media, load: loader, onChange: (s) => states.push(s), onError });
  const last = () => states.at(-1) ?? { playing: null, loading: false };
  return { media, clip, states, last, onError, loader };
}

/** Lets the pending load and play promises settle. */
async function settle() {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

describe('playing a passage from the surah recording', () => {
  it('loads, then plays from the first ayah', async () => {
    const { media, clip, last } = setup();
    clip.toggle(passage(['2:3', '2:4']), RECITER);
    expect(last()).toEqual({ playing: '2:3|2:4', loading: true });
    await settle();
    expect(last()).toEqual({ playing: '2:3|2:4', loading: false });
    expect(media.src).toBe('https://cdn.test/2.mp3');
    expect(media.currentTime).toBe(20);
    expect(media.play).toHaveBeenCalledOnce();
  });

  it('plays only a clause, from its first word to the end of its last, by word timings', async () => {
    const timed = (surah: number): ChapterAudio => {
      const audio = chapter(surah);
      const verse = audio.verses[2];
      if (verse)
        verse.words = [1, 2, 3, 4].map((position) => ({
          position,
          fromMs: verse.fromMs + (position - 1) * 2500,
          toMs: verse.fromMs + position * 2500,
        }));
      return audio;
    };
    const { media, clip, last } = setup(async (_r, s) => timed(s));
    clip.toggle({ ...passage(['2:3']), clause: { fromWord: 2, toWord: 3, cut: true } }, RECITER);
    await settle();
    expect(media.currentTime).toBe(22.5);
    media.currentTime = 27.4;
    clip.tick();
    expect(last().playing).toBe('2:3');
    media.currentTime = 27.5;
    clip.tick();
    expect(last().playing).toBeNull();
  });

  it('plays the whole verse for a clause when the recording has no word timings', async () => {
    const { media, clip } = setup();
    clip.toggle({ ...passage(['2:3']), clause: { fromWord: 2, toWord: 3, cut: false } }, RECITER);
    await settle();
    expect(media.currentTime).toBe(20);
    media.currentTime = 29.9;
    expect(clip.tick()).toBe(true);
  });

  it('stops when toggled again', async () => {
    const { media, clip, last } = setup();
    const ayah = passage(['2:3']);
    clip.toggle(ayah, RECITER);
    await settle();
    clip.toggle(ayah, RECITER);
    expect(last()).toEqual({ playing: null, loading: false });
    expect(media.paused).toBe(true);
  });

  it('stops once the playhead passes the last ayah of the range', async () => {
    const { media, clip, last } = setup();
    clip.toggle(passage(['2:3', '2:4']), RECITER);
    await settle();
    media.currentTime = 39.9;
    clip.tick();
    expect(last().playing).toBe('2:3|2:4');
    media.currentTime = 40;
    clip.tick();
    expect(last()).toEqual({ playing: null, loading: false });
    expect(media.paused).toBe(true);
  });

  it('stops when the recording ends first', async () => {
    const { media, clip, last } = setup();
    clip.toggle(passage(['2:30']), RECITER);
    await settle();
    media.ended = true;
    clip.tick();
    expect(last().playing).toBeNull();
  });

  it('plays nothing when stopped during the load', async () => {
    const pending = deferred<ChapterAudio>();
    const { media, clip, last } = setup(() => pending.promise);
    clip.toggle(passage(['2:183']), RECITER);
    clip.stop();
    pending.resolve(chapter(2));
    await settle();
    expect(media.play).not.toHaveBeenCalled();
    expect(last()).toEqual({ playing: null, loading: false });
  });

  it('reports a failed load once and returns to play', async () => {
    const { clip, last, onError } = setup(async () => {
      throw new Error('audio 502');
    });
    clip.toggle(passage(['2:183']), RECITER);
    await settle();
    expect(onError).toHaveBeenCalledOnce();
    expect(last()).toEqual({ playing: null, loading: false });
  });

  it('reports a refused play and returns to play', async () => {
    const { media, clip, last, onError } = setup();
    media.play.mockRejectedValueOnce(new Error('NotAllowedError'));
    clip.toggle(passage(['2:3']), RECITER);
    await settle();
    expect(onError).toHaveBeenCalledOnce();
    expect(last().playing).toBeNull();
  });

  it('switches to another passage, stopping the first', async () => {
    const { media, clip, last } = setup();
    clip.toggle(passage(['2:3']), RECITER);
    await settle();
    clip.toggle(passage(['2:10']), RECITER);
    expect(media.pause).toHaveBeenCalled();
    await settle();
    expect(last()).toEqual({ playing: '2:10', loading: false });
    expect(media.currentTime).toBe(90);
  });

  it('drops a play overtaken by another toggle', async () => {
    const first = deferred<ChapterAudio>();
    const { media, clip, last } = setup((_r, s) => (s === 2 ? first.promise : Promise.resolve(chapter(s))));
    clip.toggle(passage(['2:3']), RECITER);
    clip.toggle(passage(['9:20']), RECITER);
    await settle();
    first.resolve(chapter(2));
    await settle();
    expect(media.src).toBe('https://cdn.test/9.mp3');
    expect(media.play).toHaveBeenCalledOnce();
    expect(last()).toEqual({ playing: '9:20', loading: false });
  });

  it('loads each recording once per reciter', async () => {
    const { clip, loader } = setup();
    clip.toggle(passage(['2:3']), RECITER);
    await settle();
    clip.toggle(passage(['2:10']), RECITER);
    await settle();
    clip.toggle(passage(['2:11']), RECITER + 1);
    await settle();
    expect(loader.mock.calls).toEqual([
      [RECITER, 2],
      [RECITER + 1, 2],
    ]);
  });

  it('does nothing on tick while idle or loading', () => {
    const { media, clip, states } = setup(() => new Promise(() => {}));
    clip.tick();
    expect(states).toEqual([]);
    clip.toggle(passage(['2:3']), RECITER);
    media.currentTime = 999;
    clip.tick();
    expect(states).toEqual([{ playing: '2:3', loading: true }]);
  });
});
