import { JourneySkeleton } from '@/components/journey/JourneySkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <JourneySkeleton label={copy('journey.loading')} />;
}
