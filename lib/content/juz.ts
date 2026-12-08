import data from '@/content/juz.json';
import { type JuzName, juzNamesSchema } from './schemas.ts';

const names = juzNamesSchema.parse(data);

/** Where each juz's traditional name sits in QF's text (content/juz.json), juz 1–30. */
export function getJuzNames(): readonly JuzName[] {
  return names;
}
