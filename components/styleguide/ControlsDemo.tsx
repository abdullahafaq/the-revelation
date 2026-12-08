'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { Icon } from '@/components/ui/Icon';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import styles from './Demo.module.css';

export interface ControlsDemoText {
  action: string;
  bookmark: string;
  play: string;
  chip: string;
  orderLabel: string;
  segments: [string, string, string];
}

type Phase = 'idle' | 'loading' | 'success';

/** Live versions of the stateful controls: a busy button, toggles and the sliding segmented pill. */
export function ControlsDemo({ text }: { text: ControlsDemoText }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [saved, setSaved] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [chips, setChips] = useState([true, false, false]);
  const [order, setOrder] = useState('revelation');

  useEffect(() => {
    if (phase === 'idle') return;
    const next = window.setTimeout(() => setPhase(phase === 'loading' ? 'success' : 'idle'), 1500);
    return () => window.clearTimeout(next);
  }, [phase]);

  const values = ['revelation', 'mushaf', 'juz'];
  return (
    <div className={styles.stack}>
      <div className={styles.row}>
        <Button
          icon={<Icon name="arrow" size={18} />}
          loading={phase === 'loading'}
          success={phase === 'success'}
          onClick={() => setPhase('loading')}
        >
          {text.action}
        </Button>
        <Button
          loading={phase === 'loading'}
          success={phase === 'success'}
          onClick={() => setPhase('loading')}
        >
          {text.action}
        </Button>
        <IconButton
          label={text.bookmark}
          icon="bookmark"
          pressed={saved}
          onClick={() => setSaved((value) => !value)}
        />
        <IconButton
          label={text.play}
          icon={playing ? 'pause' : 'play'}
          variant="glass"
          pressed={playing}
          onClick={() => setPlaying((value) => !value)}
        />
      </div>
      <div className={styles.row}>
        {chips.map((selected, index) => (
          <Chip
            // biome-ignore lint/suspicious/noArrayIndexKey: a fixed demo list.
            key={index}
            selected={selected}
            onClick={() => setChips((all) => all.map((value, i) => (i === index ? !value : value)))}
          >
            {`${text.chip} ${index + 1}`}
          </Chip>
        ))}
        <Chip>{text.chip}</Chip>
      </div>
      <SegmentedControl
        label={text.orderLabel}
        value={order}
        onChange={setOrder}
        options={values.map((value, i) => ({ value, label: text.segments[i] ?? value }))}
      />
    </div>
  );
}
