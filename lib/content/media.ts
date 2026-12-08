import data from '@/content/media.json';
import { type MediaEntry, mediaSchema } from './schemas.ts';

const media = mediaSchema.parse(data);

/** Media keys are checked by `pnpm content:check`, so an unknown key here is a bug in code. */
export function getMedia(key: string): MediaEntry {
  const entry = media[key];
  if (!entry) throw new Error(`Unknown media key "${key}" (content/media.json)`);
  return entry;
}
