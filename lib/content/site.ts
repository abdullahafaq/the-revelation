import site from '@/content/site.json';

export type Site = typeof site;

export function getSite(): Site {
  return site;
}
