// Which /feelings/<slug> URLs can exist. proxy.ts answers every other one with the 404 page before
// any route renders, so made-up slugs never create a cache entry (each would be a KV write, D-031).
// Reads index.json directly, without zod, to keep the proxy bundle small.

import index from '../../content/feelings/index.json' with { type: 'json' };
import { feelingHref } from '../quran/route-params.ts';

const paths: ReadonlySet<string> = new Set(index.map(feelingHref));

export function isFeelingPath(pathname: string): boolean {
  return paths.has(pathname.replace(/\/$/, ''));
}
