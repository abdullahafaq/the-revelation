import type { StoryAyah } from './types.ts';

/** Translations past this many characters fill the stage at the usual size (9:40 and 33:9 do). */
const LONG_PASSAGE = 180;

/** Whether a passage needs the tighter setting to fit on one wide screen. */
export function isLongPassage(ayah: Pick<StoryAyah, 'translation'> | null | undefined): boolean {
  return (ayah?.translation.length ?? 0) > LONG_PASSAGE;
}
