import data from '@/content/images.json';
import { type ImageEntry, imagesSchema } from './schemas.ts';

const images = imagesSchema.parse(data);

/** Image keys are checked by `pnpm content:check`, so an unknown key here is a bug in code. */
export function getImage(key: string): ImageEntry {
  const image = images[key];
  if (!image) throw new Error(`Unknown image key "${key}" (content/images.json)`);
  return image;
}
