import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <PageSkeleton label={copy('common.loading')} />;
}
