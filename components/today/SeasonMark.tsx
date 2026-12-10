'use client';

import { useCallback } from 'react';
import { Button } from '@/components/ui/Button';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { useJuzRead } from '@/lib/progress/use-juz-read';

interface SeasonMarkProps {
  juz: number;
  markLabel: string;
  undoLabel: string;
  failedMessage: string;
}

/** Ramadan's "Mark as read" for tonight's juz. The record is the reader's, so it waits for the store. */
export function SeasonMark({ juz, markLabel, undoLabel, failedMessage }: SeasonMarkProps) {
  const toast = useToast();
  const onFail = useCallback(() => toast({ message: failedMessage }), [toast, failedMessage]);
  const { read, toggle } = useJuzRead(onFail);

  if (read === null) return <Skeleton width={150} height={20} shape="text" />;
  const marked = read[juz] !== undefined;
  return (
    <Button variant="link" tone="art" aria-pressed={marked} onClick={() => toggle(juz)}>
      {marked ? undoLabel : markLabel}
    </Button>
  );
}
