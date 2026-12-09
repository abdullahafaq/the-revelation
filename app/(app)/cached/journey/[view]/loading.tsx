import { JourneySkeleton } from '@/components/journey/JourneySkeleton';
import { copy } from '@/lib/content/copy';
import { getChapters } from '@/lib/content/journey';

export default function Loading() {
  return <JourneySkeleton label={copy('journey.loading')} rows={getChapters().length} />;
}
