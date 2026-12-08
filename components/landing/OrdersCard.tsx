'use client';

import { type CSSProperties, type KeyboardEvent, useRef, useState } from 'react';
import { useTicker } from '@/lib/ui/motion';
import { type OrderTile, TILE_GAP, TILE_ROW_HEIGHT, TILES_PER_ROW, tileRows } from '@/lib/ui/orders';
import { LandingCard } from './LandingCard';
import styles from './OrdersCard.module.css';

interface OrdersCardProps {
  title: string;
  line: string;
  tiles: OrderTile[];
  /** The first surah revealed, picked out in gold. */
  first: number;
  labels: {
    group: string;
    mushaf: string;
    revelation: string;
    tilesInMushaf: string;
    tilesInRevelation: string;
    makkah: string;
    madinah: string;
    first: string;
  };
}

const TICK_MS = 700;
/** Left alone, the card swaps orders every 4.2 s (the board's tick / 6). */
const TICKS_PER_SWAP = 6;

type Order = 'mushaf' | 'revelation';

/** "Two orders": 114 tiles that rearrange between the mushaf and the order of revelation. */
export function OrdersCard({ title, line, tiles, first, labels }: OrdersCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const tick = useTicker(TICK_MS, ref);
  const [picked, setPicked] = useState<Order | null>(null);
  const [hovered, setHovered] = useState(false);
  const auto: Order = Math.floor(tick / TICKS_PER_SWAP) % 2 === 1 ? 'revelation' : 'mushaf';
  // What the tiles show moves on its own and on hover; the switch itself only follows the reader.
  const order: Order = hovered ? 'revelation' : (picked ?? auto);
  const chosen: Order = picked ?? 'mushaf';
  const options = ['mushaf', 'revelation'] as const;
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const next: Order = chosen === 'mushaf' ? 'revelation' : 'mushaf';
    setPicked(next);
    buttons.current[options.indexOf(next)]?.focus();
  };

  return (
    <LandingCard
      title={title}
      line={line}
      index={2}
      tone="ivory"
      className={styles.card}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <div role="radiogroup" aria-label={labels.group} className={styles.toggle} onKeyDown={onKeyDown}>
        {options.map((value, i) => (
          // biome-ignore lint/a11y/useSemanticElements: a pill switch of two buttons, as in the board; native radios can't take this shape.
          <button
            key={value}
            ref={(node) => {
              buttons.current[i] = node;
            }}
            type="button"
            role="radio"
            aria-checked={chosen === value}
            tabIndex={chosen === value ? 0 : -1}
            className={styles.option}
            data-showing={order === value || undefined}
            onClick={() => {
              setPicked(value);
              setHovered(false);
            }}
          >
            {value === 'mushaf' ? labels.mushaf : labels.revelation}
          </button>
        ))}
      </div>
      <div ref={ref} className={styles.stage}>
        <div
          role="img"
          aria-label={order === 'mushaf' ? labels.tilesInMushaf : labels.tilesInRevelation}
          className={styles.tiles}
          style={
            {
              height: `${tileRows(tiles.length) * TILE_ROW_HEIGHT}px`,
              '--per-row': TILES_PER_ROW,
              '--row-h': `${TILE_ROW_HEIGHT}px`,
              '--gap': `${TILE_GAP}px`,
            } as CSSProperties
          }
        >
          {tiles.map((tile) => {
            const cell = tile[order];
            const index = cell.row * TILES_PER_ROW + cell.col;
            return (
              <span
                key={tile.surah}
                className={styles.tile}
                data-place={tile.surah === first ? 'first' : tile.place}
                style={
                  {
                    '--col': cell.col,
                    '--row': cell.row,
                    '--h': `${tile.height}px`,
                    transitionDelay: `${index * 4}ms`,
                  } as CSSProperties
                }
              />
            );
          })}
        </div>
      </div>
      <div className={styles.legend}>
        <span className={styles.key} data-place="makkah">
          {labels.makkah}
        </span>
        <span className={styles.key} data-place="madinah">
          {labels.madinah}
        </span>
        <span className={styles.key} data-place="first">
          {labels.first}
        </span>
      </div>
    </LandingCard>
  );
}
