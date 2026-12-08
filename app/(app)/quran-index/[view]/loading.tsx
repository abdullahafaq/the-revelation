import { QuranIndexSkeleton } from '@/components/quran/QuranIndexSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <QuranIndexSkeleton label={copy('common.loading')} />;
}
