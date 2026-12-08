import data from '@/content/site.json';
import { type Site, siteSchema } from './schemas.ts';

const site = siteSchema.parse(data);

export function getSite(): Site {
  return site;
}
