'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import type { ProgressGroup } from '@/lib/journey/progress';
import type { HeadText } from '@/lib/journey/road-model';
import type { JourneyCopy } from '@/lib/journey/types';
import styles from './ChapterChip.module.css';
import { ChapterPanel } from './ChapterPanel';

// The chip only shows below 768 px (the road's own switch), where its sheet always rises from the bottom.
const ROAD_SWITCH = 768;
const SIDEWAYS_QUERY = `(min-width: ${ROAD_SWITCH}px)`;

interface ChapterChipProps {
  /** The chapters, or the juz road's stretches. */
  heads: readonly HeadText[];
  progress: readonly ProgressGroup[] | null;
  /** The group in view (at the middle of the screen). */
  current: number;
  onPick: (index: number) => void;
  /** The list's name, which titles the sheet. */
  label: string;
  /** Above the list in the sheet (the Revelation | Mushaf switch). */
  toolbar?: ReactNode;
  t: JourneyCopy;
}

/**
 * The chip under the nav on the road down the page: it names the chapter in view and opens the
 * chapter list in a sheet (board 242–300). The sheet stays mounted while closed, so it can animate
 * out and so its dialog never mounts mid-tap.
 */
export function ChapterChip({ heads, progress, current, onPick, label, toolbar, t }: ChapterChipProps) {
  const [open, setOpen] = useState(false);
  // From 768 px the road down the page (and this sheet's dialog with it) is display: none, so an
  // open sheet would leave the page inert behind a dialog nobody can see or close.
  useEffect(() => {
    if (!open) return;
    const sideways = window.matchMedia(SIDEWAYS_QUERY);
    const shut = () => {
      if (sideways.matches) setOpen(false);
    };
    sideways.addEventListener('change', shut);
    return () => sideways.removeEventListener('change', shut);
  }, [open]);
  const head = heads[current] ?? heads[0];
  if (!head) return null;
  return (
    <>
      <button
        type="button"
        className={styles.chip}
        aria-haspopup="dialog"
        data-fixed=""
        onClick={() => setOpen(true)}
      >
        <span className={styles.text}>{head.chip}</span>
        <Icon name="down" size={12} className={styles.chevron} />
      </button>
      <div className={styles.tone}>
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title={label}
          closeLabel={t.journey.popCloseAria}
          sideFrom={ROAD_SWITCH}
          toolbar={toolbar}
        >
          <ChapterPanel
            heads={heads}
            progress={progress}
            current={current}
            onPick={(i) => {
              setOpen(false);
              onPick(i);
            }}
            label={label}
            t={t.journey}
            inSheet
          />
        </Sheet>
      </div>
    </>
  );
}
