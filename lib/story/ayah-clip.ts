import { seekMs } from '../audio/timing.ts';
import type { ChapterAudio } from '../qf/types.ts';
import type { StoryAyah } from './types.ts';

/** The few members of an `HTMLAudioElement` the clip uses, so it can be tested without a DOM. */
export interface MediaLike {
  src: string;
  currentTime: number;
  readonly ended: boolean;
  play(): Promise<void>;
  pause(): void;
}

export interface ClipState {
  /** The passage that is on, loading or sounding, by its key. */
  playing: string | null;
  loading: boolean;
}

interface ClipOptions {
  media: MediaLike;
  /** The surah's recording and its timings; rejects when they can't be had. */
  load(reciterId: number, surah: number): Promise<ChapterAudio>;
  onChange(state: ClipState): void;
  onError(): void;
}

/** A clause's start and end by its words' timings; null (play the whole verse) without them. */
function clauseSpan(audio: ChapterAudio, ayah: StoryAyah): { fromMs: number; toMs: number } | null {
  const { clause } = ayah;
  const timed =
    ayah.verses.length === 1 ? audio.verses.find((v) => v.key === ayah.verses[0]?.key) : undefined;
  if (!clause || !timed) return null;
  const first = timed.words.find((w) => w.position === clause.fromWord);
  const lastWord = timed.words.find((w) => w.position === clause.toWord);
  return first && lastWord ? { fromMs: first.fromMs, toMs: lastWord.toMs } : null;
}

const IDLE: ClipState = { playing: null, loading: false };

/**
 * Plays one passage out of a whole-surah recording: seeks to its first ayah and stops once the
 * playhead reaches the end of its last (`tick`, called every frame while it plays). A clause runs
 * from its first word to the end of its last. A play that `stop()` or another `toggle()` overtook
 * while it was loading is dropped.
 */
export function createAyahClip({ media, load, onChange, onError }: ClipOptions) {
  const recordings = new Map<string, ChapterAudio>();
  let state = IDLE;
  let endMs = 0;
  // Bumped by every toggle and stop: an async play that finds it changed has been overtaken.
  let generation = 0;

  function set(next: ClipState) {
    if (next.playing === state.playing && next.loading === state.loading) return;
    state = next;
    onChange(next);
  }

  function fail(run: number) {
    if (run !== generation) return;
    set(IDLE);
    onError();
  }

  async function recording(reciterId: number, surah: number): Promise<ChapterAudio> {
    const id = `${reciterId}:${surah}`;
    const cached = recordings.get(id);
    if (cached) return cached;
    const audio = await load(reciterId, surah);
    recordings.set(id, audio);
    return audio;
  }

  function stop() {
    generation++;
    media.pause();
    set(IDLE);
  }

  async function play(ayah: StoryAyah, reciterId: number) {
    const run = ++generation;
    media.pause();
    set({ playing: ayah.key, loading: true });
    const first = ayah.verses[0]?.key;
    const last = ayah.verses.at(-1)?.key;
    let audio: ChapterAudio;
    try {
      audio = await recording(reciterId, Number(first?.split(':')[0]));
    } catch {
      fail(run);
      return;
    }
    if (run !== generation) return;
    const span = clauseSpan(audio, ayah);
    const from = span ? span.fromMs : first ? seekMs(audio, first) : null;
    const to = span ? span.toMs : audio.verses.find((v) => v.key === last)?.toMs;
    if (from === null || to === undefined) {
      fail(run);
      return;
    }
    endMs = to;
    if (media.src !== audio.url) media.src = audio.url;
    media.currentTime = from / 1000;
    try {
      await media.play();
    } catch {
      fail(run);
      return;
    }
    if (run !== generation) {
      media.pause();
      return;
    }
    set({ playing: ayah.key, loading: false });
  }

  return {
    toggle(ayah: StoryAyah, reciterId: number) {
      if (state.playing === ayah.key) stop();
      else void play(ayah, reciterId);
    },
    stop,
    /** Stops at the passage's end; true while it is still sounding. */
    tick(): boolean {
      if (state.playing === null || state.loading) return false;
      if (media.ended || media.currentTime * 1000 >= endMs) {
        stop();
        return false;
      }
      return true;
    },
  };
}
