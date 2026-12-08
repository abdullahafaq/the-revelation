import en from '@/content/copy/en.json';
import { copySchema } from './schemas.ts';

type Copy = typeof en;
export type CopyKey = { [Page in keyof Copy]: `${Page & string}.${keyof Copy[Page] & string}` }[keyof Copy];

const strings = copySchema.parse(en);

type Values = Readonly<Record<string, string | number>>;

/** Page copy from content/copy/en.json, with `{name}` placeholders filled from `values`. */
export function copy(key: CopyKey, values?: Values): string {
  const [page = '', element = ''] = key.split('.');
  return pageCopy(page as keyof Copy, element, values);
}

/** For element ids that come from content (e.g. nav ids in site.json), so they can't be typed. */
export function pageCopy(page: keyof Copy, element: string, values?: Values): string {
  const template = strings[page]?.[element];
  if (template === undefined) throw new Error(`Missing copy "${page}.${element}" (content/copy/en.json)`);
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => String(values[name] ?? placeholder));
}
