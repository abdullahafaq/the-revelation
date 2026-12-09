import { fetchWithRetry } from '../async/fetch-retry.ts';
import type { ChapterAudio } from '../qf/types.ts';

function isChapterAudio(value: unknown): value is ChapterAudio {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ChapterAudio).url === 'string' &&
    Array.isArray((value as ChapterAudio).verses)
  );
}

/** A surah's recording and its timings from our /api/audio route; rejects on any failure. */
export async function fetchChapterAudio(reciterId: number, surah: number): Promise<ChapterAudio> {
  const response = await fetchWithRetry(`/api/audio/${reciterId}/${surah}`);
  if (!response.ok) throw new Error(`audio ${response.status}`);
  const data: unknown = await response.json();
  if (!isChapterAudio(data)) throw new Error('audio: unexpected response');
  return data;
}
