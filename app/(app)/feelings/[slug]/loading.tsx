import { FeelingSkeleton } from '@/components/feelings/FeelingSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <FeelingSkeleton label={copy('common.loading')} />;
}
