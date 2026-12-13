import data from '@/content/ambient.json';
import { type AmbientContent, ambientSchema } from './schemas.ts';

const ambient = ambientSchema.parse(data);

/** The /ambient page's hero, suggestion and shelves. */
export function getAmbientContent(): AmbientContent {
  return ambient;
}
