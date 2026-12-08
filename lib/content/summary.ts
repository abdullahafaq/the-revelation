import { getDuas } from './duas.ts';
import { getFeelings } from './feelings.ts';
import { getChapters } from './journey.ts';
import { getRevelationOrder } from './revelation-order.ts';
import { getStoryParts } from './story.ts';
import { getSurahStories } from './surahs.ts';

export interface ContentSummary {
  surahs: number;
  withBehind: number;
  chapters: number;
  storyParts: number;
  feelings: number;
  duas: number;
  drafts: number;
  /** The first surahs in revelation order, as a sample. */
  firstRevealed: number[];
}

/** Counts for the styleguide's content panel: what's in content/ right now. */
export async function getContentSummary(): Promise<ContentSummary> {
  const [surahs, feelings] = await Promise.all([getSurahStories(), getFeelings()]);
  const chapters = getChapters();
  const parts = getStoryParts();
  const { duas } = getDuas();
  const statuses = [...surahs, ...chapters, ...parts, ...feelings, ...duas].map((item) => item.status);
  return {
    surahs: surahs.length,
    withBehind: surahs.filter((s) => s.behind.length > 0).length,
    chapters: chapters.length,
    storyParts: parts.length,
    feelings: feelings.length,
    duas: duas.length,
    drafts: statuses.filter((status) => status === 'draft').length,
    firstRevealed: getRevelationOrder().slice(0, 5),
  };
}
