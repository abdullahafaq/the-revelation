import { QuestionsSkeleton } from '@/components/questions/QuestionsSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <QuestionsSkeleton label={copy('common.loading')} />;
}
