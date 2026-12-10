import { ExploreSkeleton } from '@/components/explore/ExploreSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <ExploreSkeleton label={copy('common.loading')} />;
}
