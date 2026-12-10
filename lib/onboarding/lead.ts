import { seasonFor } from '../season/hijri.ts';
import { parsePreview } from '../today/preview.ts';

export type WelcomeLead = 'ramadan' | 'normal';

/**
 * /welcome's lead line: the Ramadan greeting during Ramadan (Today's calendar), else the usual one.
 * `?preview=ramadan` and `?preview=normal` force either, as on Today.
 */
export function welcomeLead(date: Date, search: string): WelcomeLead {
  const { season } = parsePreview(search);
  if (season === 'ramadan') return 'ramadan';
  if (season !== undefined) return 'normal';
  return seasonFor(date, { previewRamadan: false }).ramadan ? 'ramadan' : 'normal';
}
