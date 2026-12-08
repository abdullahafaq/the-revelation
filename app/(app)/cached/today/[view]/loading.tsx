import { TodaySkeleton } from '@/components/today/TodaySkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <TodaySkeleton label={copy('common.loading')} />;
}
