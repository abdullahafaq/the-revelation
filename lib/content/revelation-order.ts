import data from '@/content/revelation-order.json';
import { revelationOrderSchema } from './schemas.ts';

const order = revelationOrderSchema.parse(data);

/** Surah numbers in the order they were revealed (Tanzil). */
export function getRevelationOrder(): readonly number[] {
  return order;
}

/** The surahs either side of `surah` in revelation order; null at either end. */
export function neighbours(surah: number): { prev: number | null; next: number | null; index: number } {
  const index = order.indexOf(surah);
  if (index === -1) return { prev: null, next: null, index };
  return { prev: order[index - 1] ?? null, next: order[index + 1] ?? null, index };
}
