import en from '@/content/copy/en.json';
import { copySchema } from './schemas.ts';

type Copy = typeof en;
export type CopyKey = { [Page in keyof Copy]: `${Page & string}.${keyof Copy[Page] & string}` }[keyof Copy];

const strings = copySchema.parse(en);

/** Page copy from content/copy/en.json, with `{name}` placeholders filled from `values`. */
export function copy(key: CopyKey, values?: Readonly<Record<string, string | number>>): string {
  const [page = '', element = ''] = key.split('.');
  const template = strings[page]?.[element];
  if (template === undefined) throw new Error(`Missing copy "${key}" (content/copy/en.json)`);
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values[name] ?? placeholder));
}
