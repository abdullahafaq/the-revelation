'use client';

import { useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import type { ProgressGroup } from '@/lib/journey/progress';
import type { JourneyChapter, JourneyCopy } from '@/lib/journey/types';
import { fill } from '@/lib/text/template';
import styles from './ChapterChip.module.css';
import { ChapterPanel } from './ChapterPanel';

// The chip only shows below 768 px (the road's own switch), where its sheet always rises from the bottom.
const SHEET_SIDE_FROM = 768;

interface ChapterChipProps {
  chapters: readonly JourneyChapter[];
  progress: readonly ProgressGroup[] | null;
  /** The chapter in view (at the middle of the screen). */
  current: number;
  onPick: (index: number) => void;
  t: JourneyCopy;
}

/**
 * The chip under the nav on the road down the page: it names the chapter in view and opens the
 * chapter list in a sheet (board 242–300). The sheet stays mounted while closed, so it can animate
 * out and so its dialog never mounts mid-tap.
 */
export function ChapterChip({ chapters, progress, current, onPick, t }: ChapterChipProps) {
  const [open, setOpen] = useState(false);
  const chapter = chapters[current] ?? chapters[0];
  if (!chapter) return null;
  return (
    <>
      <button
        type="button"
        className={styles.chip}
        aria-haspopup="dialog"
        data-fixed=""
        onClick={() => setOpen(true)}
      >
        <span className={styles.text}>
          {fill(t.journey.mobileChipChapter, { n: chapter.id, title: chapter.title })}
        </span>
        <Icon name="down" size={12} className={styles.chevron} />
      </button>
      <div className={styles.tone}>
        <Sheet
          open={open}
          onClose={() => setOpen(false)}
          title={t.journey.chaptersListAria}
          closeLabel={t.journey.popCloseAria}
          sideFrom={SHEET_SIDE_FROM}
        >
          <ChapterPanel
            chapters={chapters}
            progress={progress}
            current={current}
            onPick={(i) => {
              setOpen(false);
              onPick(i);
            }}
            t={t.journey}
            inSheet
          />
        </Sheet>
      </div>
    </>
  );
}
