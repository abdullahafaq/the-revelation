import index from '@/content/feelings/index.json';
import { type Feeling, feelingSchema, feelingsIndexSchema } from './schemas.ts';

const slugs = feelingsIndexSchema.parse(index);

/** The feeling slugs in index.json order. */
export function getFeelingSlugs(): readonly string[] {
  return slugs;
}

/** The feelings in index.json order; each lives in its own file so it can be edited alone. */
export async function getFeelings(): Promise<Feeling[]> {
  return Promise.all(
    slugs.map(async (slug) => feelingSchema.parse((await import(`@/content/feelings/${slug}.json`)).default)),
  );
}
