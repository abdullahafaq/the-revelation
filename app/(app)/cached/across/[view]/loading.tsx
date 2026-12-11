import { AcrossSkeleton } from '@/components/across/AcrossSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <AcrossSkeleton label={copy('common.loading')} />;
}
