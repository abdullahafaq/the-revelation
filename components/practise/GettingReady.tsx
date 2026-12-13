import { ListenerPanel } from '@/components/recite/ListenerPanel';
import { WaitReel } from '@/components/recite/WaitReel';
import type { PractiseData } from '@/lib/recite/practise-types';
import type { PractiseRun } from '@/lib/recite/use-practise-run';
import blocks from './blocks.module.css';
import styles from './GettingReady.module.css';

interface GettingReadyProps {
  data: PractiseData;
  run: PractiseRun;
  /** Something to read while the first download runs. */
  downloading: boolean;
  onStart(): void;
  onStop(): void;
  onDismiss(): void;
}

/** Between Start and the recitation: the listener downloading or opening, or why it couldn't. */
export function GettingReady({ data, run, downloading, onStart, onStop, onDismiss }: GettingReadyProps) {
  const { copy } = data;
  return (
    <div className={styles.wait}>
      <section className={`${blocks.card} ${styles.card}`}>
        <h1 className="visually-hidden">{copy.title}</h1>
        <ListenerPanel
          phase={run.phase}
          error={run.error}
          copy={copy}
          level={run.level}
          startAria={copy.startAria ?? ''}
          idle={null}
          listening={null}
          onStart={onStart}
          onContinue={run.resume}
          onStop={onStop}
          onDismiss={onDismiss}
        />
      </section>
      {downloading && data.waitItems.length > 0 ? (
        <WaitReel items={data.waitItems} copy={data.waitCopy} />
      ) : null}
    </div>
  );
}
