import 'server-only';
import { copyGroup } from '../content/copy.ts';
import { getImage } from '../content/images.ts';
import { getSite } from '../content/site.ts';
import type { AmbientScene, ReaderImage } from './types.ts';

/** The mushaf's paintings, offered in ambient mode too, with the mushaf's own labels (D-153). */
export function ambientScenes(): AmbientScene[] {
  const labels: Record<string, string | undefined> = copyGroup('recite');
  return getSite().quran.mushafBackdrops.map(({ id, image }) => ({
    id,
    label: labels[`backdrop${id[0]?.toUpperCase() ?? ''}${id.slice(1)}`] ?? id,
    image: toReaderImage(image),
  }));
}

export function toReaderImage(key: string): ReaderImage {
  const image = getImage(key);
  return {
    src: image.src,
    portrait: image.portrait ?? null,
    width: image.width,
    height: image.height,
    alt: image.alt,
    focal: image.focal ?? null,
    base: image.base ?? null,
  };
}
