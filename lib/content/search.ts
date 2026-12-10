import data from '@/content/search.json';
import { type SearchContent, searchContentSchema } from './schemas.ts';

const search = searchContentSchema.parse(data);

export function getSearchContent(): SearchContent {
  return search;
}
