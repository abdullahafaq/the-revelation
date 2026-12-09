import data from '@/content/journey/stretches.json';
import { type Stretch, stretchesSchema } from './schemas.ts';

const stretches = stretchesSchema.parse(data);

/** The juz road's six stretches, juz 1–30 in order. */
export function getStretches(): readonly Stretch[] {
  return stretches;
}
