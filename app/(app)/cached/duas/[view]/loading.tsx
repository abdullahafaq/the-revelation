import { DuasSkeleton } from '@/components/duas/DuasSkeleton';
import { copy } from '@/lib/content/copy';

export default function Loading() {
  return <DuasSkeleton label={copy('common.loading')} />;
}
