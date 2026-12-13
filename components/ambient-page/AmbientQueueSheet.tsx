import { QueueList } from '@/components/ambient/QueueList';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import type { UpNextControls } from '@/lib/ambient/use-up-next';
import type { AmbientCopy } from '@/lib/reader/types';
import styles from './AmbientQueueSheet.module.css';

interface AmbientQueueSheetProps {
  t: AmbientCopy;
  open: boolean;
  onClose(): void;
  upNext: UpNextControls;
  nameOf(surah: number): string;
}

/** The queue on the page: put it in order, take surahs out, or clear it. */
export function AmbientQueueSheet({ t, open, onClose, upNext, nameOf }: AmbientQueueSheetProps) {
  const { queue } = upNext.state;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t.surah.ambientQueue}
      closeLabel={t.surah.ambientUpNextCloseAria}
      footer={
        queue.length > 0 ? (
          <Button
            variant="glass"
            onClick={() => {
              upNext.clear();
              onClose();
            }}
          >
            {t.surah.ambientQueueClearAll}
          </Button>
        ) : null
      }
    >
      <div className={styles.body}>
        <QueueList
          t={t.surah}
          queue={queue}
          nameOf={nameOf}
          onMove={upNext.move}
          onRemove={(surah) => {
            upNext.remove(surah);
            if (queue.length === 1) onClose();
          }}
        />
      </div>
    </Sheet>
  );
}
