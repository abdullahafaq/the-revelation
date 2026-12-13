import data from '@/content/ambient.json';
import lengthsData from '@/content/surah-lengths.json';
import { type AmbientContent, ambientSchema, surahLengthsSchema } from './schemas.ts';

const ambient = ambientSchema.parse(data);

const lengths = surahLengthsSchema.parse(lengthsData);

/** How long the default reciter takes over a surah, in seconds; null when it couldn't be measured. */
export function getSurahSeconds(surah: number): number | null {
  return lengths.seconds[String(surah)] ?? null;
}

/** The /ambient page's hero, suggestion and shelves. */
export function getAmbientContent(): AmbientContent {
  return ambient;
}
