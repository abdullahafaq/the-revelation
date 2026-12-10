import { TheyAskSkeleton } from '@/components/they-ask/TheyAskSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <TheyAskSkeleton label={copy('common.loading')} />;
}
