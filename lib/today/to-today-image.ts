import type { ImageEntry } from '../content/schemas.ts';
import type { TodayImage } from './types.ts';

export function toTodayImage(entry: ImageEntry): TodayImage {
  return {
    src: entry.src,
    portrait: entry.portrait ?? null,
    focal: entry.focal ?? null,
    base: entry.base ?? null,
  };
}
