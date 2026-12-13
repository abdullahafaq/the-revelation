import data from '@/content/errors.json';

/**
 * Copy for the error pages. They are client components, and the site-wide one has no layout to hand it
 * copy, so this small file ships to the browser instead of en.json. Its schema runs in
 * `pnpm content:check` only, to keep zod out of every page's bundle.
 */
export const ERRORS = data;
