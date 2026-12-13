import { fetchWithRetry } from '../async/fetch-retry.ts';
import type { MushafPagePayload } from './mushaf-lines.ts';
import type { AyahRef } from './passage.ts';

export interface PageBounds {
  from: AyahRef;
  to: AyahRef;
}

/** The first and last ayah on a mushaf page, from its words. The Madani mushaf ends every page at an ayah's end. */
export function pageBounds(page: MushafPagePayload): PageBounds | null {
  const words = page.lines.flatMap((line) => (line.kind === 'words' ? line.words : []));
  const first = words[0];
  const last = words.at(-1);
  return first && last
    ? { from: { surah: first.surah, ayah: first.ayah }, to: { surah: last.surah, ayah: last.ayah } }
    : null;
}

const known = new Map<number, PageBounds>();

export async function fetchPageBounds(page: number): Promise<PageBounds> {
  const cached = known.get(page);
  if (cached) return cached;
  const response = await fetchWithRetry(`/api/mushaf/${page}`);
  if (!response.ok) throw new Error(`mushaf ${response.status}`);
  const bounds = pageBounds((await response.json()) as MushafPagePayload);
  if (!bounds) throw new Error(`mushaf page ${page} has no words`);
  known.set(page, bounds);
  return bounds;
}
