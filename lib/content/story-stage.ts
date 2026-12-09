import data from '@/content/story/stage.json';
import { type StageEntry, stageSchema } from './schemas.ts';

const stage = stageSchema.parse(data);

/** How each story part is framed: panel side, painting positions and the timeline's year. */
export function getStoryStage(): readonly StageEntry[] {
  return stage;
}
