import { describe, expect, it } from 'vitest';
import { getRevelationOrder } from '@/lib/content/revelation-order';
import { PREF_LIMITS } from '@/lib/progress/local-store';
import {
  ambientFontFit,
  consumeAmbientContinue,
  formatSleepRemaining,
  markAmbientContinue,
  nextAmbientSurah,
  nextSurahInOrder,
  SLEEP_FADE_MS,
  sleepTimerVolume,
  stepAmbientTextSize,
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

describe('nextAmbientSurah', () => {
  const revLink = {
    number: 73,
    name: 'Al-Muzzammil',
    meaning: 'The Enshrouded One',
    versesCount: 20,
    revealed: 3,
    line: null,
  };
  const mushafLink = {
    number: 69,
    name: 'Al-Haqqah',
    meaning: 'The Reality',
    versesCount: 52,
    revealed: 78,
    line: null,
  };

  it('picks nextRevealed for rev and nextMushaf for juz', () => {
    expect(nextAmbientSurah('rev', { nextRevealed: revLink, nextMushaf: mushafLink })).toBe(revLink);
    expect(nextAmbientSurah('juz', { nextRevealed: revLink, nextMushaf: mushafLink })).toBe(mushafLink);
    expect(nextAmbientSurah('rev', { nextRevealed: null, nextMushaf: mushafLink })).toBeNull();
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

describe('stepAmbientTextSize', () => {
  it('steps both sizes and clamps at PREF_LIMITS', () => {
    expect(stepAmbientTextSize({ arabicSize: 34, translationSize: 18 }, 1)).toEqual({
      arabicSize: 36,
      translationSize: 19,
    });
    expect(stepAmbientTextSize({ arabicSize: 26, translationSize: 15 }, -1)).toEqual({
      arabicSize: 26,
      translationSize: 15,
    });
    expect(stepAmbientTextSize({ arabicSize: 48, translationSize: 26 }, 1)).toEqual({
      arabicSize: 48,
      translationSize: 26,
    });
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
