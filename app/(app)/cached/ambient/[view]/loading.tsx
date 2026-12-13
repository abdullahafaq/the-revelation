import { AmbientSkeleton } from '@/components/ambient-page/AmbientSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <AmbientSkeleton label={copy('common.loading')} />;
}
