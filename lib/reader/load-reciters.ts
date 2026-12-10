import 'server-only';
import { isReciterShown } from '../content/site.ts';
import { getChapterReciters } from '../qf/content.ts';
import type { Reciter } from '../qf/types.ts';

/** The chapter reciters the site offers: the reader's Aa panel and Profile's Settings list the same ones. */
export async function getShownReciters(): Promise<Reciter[]> {
  return (await getChapterReciters()).filter((reciter) => isReciterShown(reciter.id));
}
