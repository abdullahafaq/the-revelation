import { FeelingsGridSkeleton } from '@/components/feelings/FeelingsGridSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <FeelingsGridSkeleton label={copy('common.loading')} />;
}
