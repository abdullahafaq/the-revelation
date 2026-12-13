import { z } from 'zod';
import { PROGRESS_KEYS } from '../progress/keys.ts';
import { SURAH_COUNT } from '../quran/verse-key.ts';
import { EMPTY_UP_NEXT, enqueue, type UpNext } from './up-next.ts';

/** Where the listener last was in ambient, kept apart from the reader's saved place (D-168). */
export interface Heard {
  surah: number;
  ayah: number;
  /** Seconds from that ayah to the end of the surah, from the recording that was playing. */
  leftSeconds?: number | undefined;
}

export interface AmbientSaved {
  upNext: UpNext;
  heard: Heard | null;
}

const surah = z.number().int().min(1).max(SURAH_COUNT);
// Each field falls back on its own, so one bad value never costs the listener the rest.
const savedSchema = z.object({
  queue: z.array(z.unknown()).catch([]),
  autoplay: z.boolean().catch(EMPTY_UP_NEXT.autoplay),
  order: z.enum(['mushaf', 'revelation']).catch(EMPTY_UP_NEXT.order),
  heard: z
    .object({
      surah,
      ayah: z.number().int().min(1),
      leftSeconds: z.number().int().min(0).optional().catch(undefined),
    })
    .nullable()
    .catch(null),
});

export function readAmbientSaved(storage: Pick<Storage, 'getItem'> | null): AmbientSaved {
  let raw: unknown = {};
  try {
    raw = JSON.parse(storage?.getItem(PROGRESS_KEYS.ambient) ?? '{}');
  } catch {
    // Private mode or a broken value: start afresh.
  }
  const parsed = savedSchema.safeParse(raw);
  if (!parsed.success) return { upNext: EMPTY_UP_NEXT, heard: null };
  const { queue, autoplay, order, heard } = parsed.data;
  const clean = queue.reduce<readonly number[]>((list, item) => {
    const n = surah.safeParse(item);
    return n.success ? enqueue(list, n.data) : list;
  }, []);
  return { upNext: { queue: clean, autoplay, order }, heard };
}

export function writeAmbientSaved(storage: Pick<Storage, 'setItem'> | null, saved: AmbientSaved): void {
  try {
    storage?.setItem(PROGRESS_KEYS.ambient, JSON.stringify({ ...saved.upNext, heard: saved.heard }));
  } catch {
    // Full or blocked storage: the queue still holds for this visit.
  }
}
