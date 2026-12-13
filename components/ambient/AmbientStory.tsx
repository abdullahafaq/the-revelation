'use client';

import { useEffect } from 'react';
import { Moment } from '@/components/reader/Moment';
import type { ReaderCopy } from '@/lib/reader/types';
import type { SurahStoryAnswer } from '@/lib/reader/use-surah-story';

interface AmbientStoryProps {
  t: Pick<ReaderCopy, 'surah'>;
  story: SurahStoryAnswer;
  /** The last slide's button. */
  startLabel: string;
  onStart(): void;
  onClose(): void;
}

/** The reader's own story slides over ambient, with the page behind held still (D-168). */
export function AmbientStory({ t, story, startLabel, onStart, onClose }: AmbientStoryProps) {
  useEffect(() => {
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
    };
  }, []);
  return (
    <Moment
      data={story.data}
      t={t}
      highlight={story.highlight}
      words={{ start: startLabel, skip: t.surah.ambientStorySkip }}
      onStart={onStart}
      onClose={onClose}
    />
  );
}
