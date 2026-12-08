import data from '@/content/story/parts.json';
import { type StoryPart, storyPartsSchema } from './schemas.ts';

const parts = storyPartsSchema.parse(data);

export function getStoryParts(): readonly StoryPart[] {
  return parts;
}
