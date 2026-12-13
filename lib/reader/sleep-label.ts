import { fill } from '../text/template.ts';
import { formatSleepRemaining } from './ambient.ts';
import type { ReaderCopy } from './types.ts';
import type { Ambient } from './use-ambient.ts';

/** What the sleep timer says while it runs: the time left, or what it is waiting for. */
export function sleepLabel(
  t: ReaderCopy['surah'],
  sleep: Pick<Ambient['sleep'], 'option' | 'leftMs'>,
): string {
  if (sleep.option === 'surah') return t.ambientSleepSurah;
  if (sleep.leftMs <= 0) return t.ambientSleepFinishing;
  return fill(t.ambientSleepRemaining, { time: formatSleepRemaining(sleep.leftMs) });
}
