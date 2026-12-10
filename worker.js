// The Worker entry (wrangler.jsonc "main"): OpenNext's built worker, with the page cache header
// rewritten for browsers so a phone never shows a page from before a deploy (D-105).
import openNext from './.open-next/worker.js';
import { revalidateInBrowser } from './lib/security/browser-cache.ts';

export default {
  async fetch(request, env, ctx) {
    return revalidateInBrowser(await openNext.fetch(request, env, ctx));
  },
};
