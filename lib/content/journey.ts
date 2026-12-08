import data from '@/content/journey/chapters.json';
import { type Chapter, chaptersSchema } from './schemas.ts';

const chapters = chaptersSchema.parse(data);

export function getChapters(): readonly Chapter[] {
  return chapters;
}
