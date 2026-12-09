import { StorySkeleton } from '@/components/story/StorySkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <StorySkeleton label={copy('story.loading')} />;
}
