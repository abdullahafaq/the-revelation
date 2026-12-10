'use client';

import { SegmentedControl } from '@/components/ui/SegmentedControl';
import type { DuasViewName } from '@/lib/duas/types';
import { useDuasSession } from './DuasSession';

/** "The prophets / By need", in the hero. */
export function DuasViewSwitch() {
  const { t, view, setView } = useDuasSession();
  return (
    <SegmentedControl
      label={t.duas.viewsAria}
      tone="art"
      value={view}
      onChange={(value) => setView(value as DuasViewName)}
      options={[
        { value: 'prophets', label: t.duas.viewProphets },
        { value: 'need', label: t.duas.viewNeed },
      ]}
    />
  );
}
