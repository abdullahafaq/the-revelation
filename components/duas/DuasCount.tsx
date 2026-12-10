'use client';

import { fill } from '@/lib/text/template';
import { useDuasSession } from './DuasSession';

/** "1 dua" or "3 duas". */
export function DuasCount({ n, className }: { n: number; className: string | undefined }) {
  const { t } = useDuasSession();
  return <span className={className}>{n === 1 ? t.duas.duaCountOne : fill(t.duas.duaCount, { n })}</span>;
}
