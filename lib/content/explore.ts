import data from '@/content/explore.json';
import { type ExploreContent, exploreSchema } from './schemas.ts';

const explore = exploreSchema.parse(data);

export function getExplore(): ExploreContent {
  return explore;
}
