import { ReaderSkeleton } from '@/components/reader/ReaderSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <ReaderSkeleton label={copy('common.loading')} />;
}
