// Which /feelings/<slug> URLs can exist. proxy.ts answers every other one with the 404 page before
// any route renders, so made-up slugs never create a cache entry (each would be a KV write, D-031).
// Reads index.json directly, without zod, to keep the proxy bundle small.

import index from '../../content/feelings/index.json' with { type: 'json' };

const slugs: ReadonlySet<string> = new Set(index);

export function isFeelingPath(pathname: string): boolean {
  const [first = '', slug = '', ...rest] = pathname.replace(/\/$/, '').split('/').slice(1);
  return first === 'feelings' && rest.length === 0 && slugs.has(slug);
}
