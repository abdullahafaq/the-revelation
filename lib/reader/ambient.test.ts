import { describe, expect, it } from 'vitest';
import { getRevelationOrder } from '@/lib/content/revelation-order';
import { PREF_LIMITS } from '@/lib/progress/local-store';
import {
  afterSurah,
  ambientDim,
  ambientFontFit,
  ambientGesture,
  ambientZoomScale,
  consumeAmbientContinue,
  dayPart,
  formatSleepRemaining,
  largestFit,
  markAmbientContinue,
  nextSurahInOrder,
  SLEEP_FADE_MS,
  sleepFinish,
  sleepTimerVolume,
} from './ambient.ts';

describe('nextSurahInOrder', () => {
  const rev = getRevelationOrder();

  it('follows revelation order and stops after the last revealed surah (110)', () => {
    expect(nextSurahInOrder(96, 'rev', rev)).toBe(68);
    expect(nextSurahInOrder(68, 'rev', rev)).toBe(73);
    expect(nextSurahInOrder(9, 'rev', rev)).toBe(110);
    expect(nextSurahInOrder(110, 'rev', rev)).toBeNull();
  });

  it('follows mushaf order (juz) and stops after surah 114', () => {
    expect(nextSurahInOrder(1, 'juz', rev)).toBe(2);
    expect(nextSurahInOrder(68, 'juz', rev)).toBe(69);
    expect(nextSurahInOrder(113, 'juz', rev)).toBe(114);
    expect(nextSurahInOrder(114, 'juz', rev)).toBeNull();
  });

  it('returns null for out-of-range surahs', () => {
    expect(nextSurahInOrder(0, 'juz', rev)).toBeNull();
    expect(nextSurahInOrder(999, 'rev', rev)).toBeNull();
  });
});

describe('sleepTimerVolume and formatSleepRemaining', () => {
  it('stays at full volume before the 10 s fade window', () => {
    expect(sleepTimerVolume(60_000)).toBe(1);
    expect(sleepTimerVolume(SLEEP_FADE_MS)).toBe(1);
  });

  it('fades smoothly to 0 across the last 10 seconds', () => {
    expect(sleepTimerVolume(5000)).toBe(0.5);
    expect(sleepTimerVolume(2500)).toBe(0.25);
    expect(sleepTimerVolume(0)).toBe(0);
    expect(sleepTimerVolume(-500)).toBe(0);
  });

  it('formats remaining countdown cleanly', () => {
    expect(formatSleepRemaining(15 * 60 * 1000)).toBe('15:00');
    expect(formatSleepRemaining(65_100)).toBe('1:06');
    expect(formatSleepRemaining(9_001)).toBe('0:10');
    expect(formatSleepRemaining(0)).toBe('0:00');
  });
});

describe('ambientFontFit', () => {
  it('keeps the reader sizes for normal ayahs', () => {
    const fit = ambientFontFit(80, 120, 34, 18);
    expect(fit).toEqual({ arabicPx: 34, translationPx: 18, long: false });
  });

  it('scales down gradually for long ayahs like 2:282 while respecting PREF_LIMITS', () => {
    const medium = ambientFontFit(300, 350, 40, 22);
    expect(medium.long).toBe(true);
    expect(medium.arabicPx).toBeLessThan(40);
    expect(medium.arabicPx).toBeGreaterThanOrEqual(PREF_LIMITS.arabicSize.min);

    const veryLong = ambientFontFit(950, 1400, 34, 18);
    expect(veryLong.long).toBe(true);
    expect(veryLong.arabicPx).toBe(PREF_LIMITS.arabicSize.min);
    expect(veryLong.translationPx).toBe(PREF_LIMITS.translationSize.min);
  });
});

describe('ambientZoomScale', () => {
  const size = { arabicPx: 60, translationPx: 26 };
  const steps = Array.from({ length: 16 }, (_, i) => 50 + i * 10);

  it('runs from half to double, with 100 as the sizes are', () => {
    expect(ambientZoomScale(50, size, 2)).toBe(0.5);
    expect(ambientZoomScale(100, size, 2)).toBe(1);
    expect(ambientZoomScale(150, size, 2)).toBe(1.5);
    expect(ambientZoomScale(200, size, 2)).toBe(2);
  });

  it('stops at a readable size, and where the longest word fits, with every step still changing it', () => {
    const small = { arabicPx: 26, translationPx: 15 };
    expect(26 * ambientZoomScale(50, small, 1.6)).toBeGreaterThanOrEqual(18);
    expect(15 * ambientZoomScale(50, small, 1.6)).toBeGreaterThanOrEqual(12);
    expect(ambientZoomScale(200, small, 1.6)).toBeCloseTo(1.6);
    const scales = steps.map((zoom) => ambientZoomScale(zoom, small, 1.6));
    expect(scales.every((scale, i) => i === 0 || scale > (scales[i - 1] ?? 0))).toBe(true);
  });
});

describe('ambient continuation handoff', () => {
  it('consumes a fresh handoff once and rejects stale or mismatched surahs', () => {
    const data = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => {
        data.set(k, v);
      },
      removeItem: (k: string) => {
        data.delete(k);
      },
    } as Storage;

    markAmbientContinue(68, fakeStorage);
    expect(consumeAmbientContinue(73, Date.now(), fakeStorage)).toBe(false);

    markAmbientContinue(68, fakeStorage);
    expect(consumeAmbientContinue(68, Date.now(), fakeStorage)).toBe(true);
    expect(consumeAmbientContinue(68, Date.now(), fakeStorage)).toBe(false);

    markAmbientContinue(68, fakeStorage);
    expect(consumeAmbientContinue(68, Date.now() + 60_000, fakeStorage)).toBe(false);
  });
});

describe('sleepFinish', () => {
  it('fades with the time the ayah has left and is done at its end', () => {
    expect(sleepFinish(10_000, 10_000, 10_000)).toEqual({ done: false, volume: 1 });
    expect(sleepFinish(5000, 5060, 10_000)).toEqual({ done: false, volume: 0.5 });
    expect(sleepFinish(30, 90, 10_000).done).toBe(true);
    // The last word is still sounding.
    expect(sleepFinish(100, 160, 10_000).done).toBe(false);
  });

  it('is done when a new ayah has begun (more time left than before), but not on timer jitter', () => {
    expect(sleepFinish(7000, 120, 10_000).done).toBe(true);
    expect(sleepFinish(5010, 5000, 10_000).done).toBe(false);
  });

  it('starts from full volume when the last ayah is shorter than the fade', () => {
    expect(sleepFinish(3000, 3000, 3000).volume).toBe(1);
  });
});

describe('largestFit', () => {
  it('finds the largest scale that fits, and stays at 1 when none above it does', () => {
    expect(largestFit((s) => s <= 1.4, 1.8)).toBe(1.4);
    expect(largestFit(() => true, 1.8)).toBe(1.8);
    expect(largestFit(() => false, 1.8)).toBe(1);
  });
});

describe('afterSurah', () => {
  it('lets sleep win over loop, and loop over moving on', () => {
    expect(afterSurah('surah', 'surah')).toBe('stop');
    expect(afterSurah(15, 'surah')).toBe('repeat');
    expect(afterSurah(0, 'ayah')).toBe('repeat');
    expect(afterSurah(0, 'off')).toBe('next');
  });
});

describe('dayPart', () => {
  it('splits the day by the clock', () => {
    expect([0, 3, 4, 6, 7, 16, 17, 19, 20, 23].map(dayPart)).toEqual([
      'night',
      'night',
      'dawn',
      'dawn',
      'day',
      'day',
      'sunset',
      'sunset',
      'night',
      'night',
    ]);
  });
});

describe('ambientGesture', () => {
  it('reads swipes left and right, and a still short touch as a tap', () => {
    expect(ambientGesture(-80, 10, 200)).toBe('next');
    expect(ambientGesture(80, -10, 200)).toBe('prev');
    expect(ambientGesture(2, 3, 120)).toBe('tap');
  });

  it('leaves scrolling, short drags and long presses alone', () => {
    expect(ambientGesture(-60, 90, 200)).toBeNull();
    expect(ambientGesture(-30, 0, 200)).toBeNull();
    expect(ambientGesture(0, 0, 900)).toBeNull();
  });
});

describe('ambientDim', () => {
  it('dims the words less than the painting', () => {
    expect(ambientDim(100)).toEqual({ shade: 0, text: 1 });
    expect(ambientDim(30)).toEqual({ shade: 0.7, text: 0.65 });
  });
});
