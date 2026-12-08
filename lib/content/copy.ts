import en from '@/content/copy/en.json';
import { fill } from '../text/template.ts';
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
  return fill(template, values);
}

/** A whole copy group as raw templates, for a client island that fills its own placeholders. */
export function copyGroup<Page extends keyof Copy>(page: Page): Copy[Page] {
  // Validated against copySchema above; the JSON's own type gives each group its key names.
  return strings[page] as Copy[Page];
}
