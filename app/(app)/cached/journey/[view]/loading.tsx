import { JourneySkeleton } from '@/components/journey/JourneySkeleton';
import { copy } from '@/lib/content/copy';
import { getChapters } from '@/lib/content/journey';
import { estimatedRoadBox } from '@/lib/journey/layout-mobile';
import { SURAH_COUNT } from '@/lib/quran/verse-key';

export default function Loading() {
  const chapters = getChapters().length;
  return (
    <JourneySkeleton
      label={copy('journey.loading')}
      rows={chapters}
      roadBox={estimatedRoadBox(SURAH_COUNT, chapters)}
    />
  );
}
