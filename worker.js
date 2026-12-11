// The Worker entry (wrangler.jsonc "main"): OpenNext's built worker, with the page cache header
// rewritten for browsers so a phone never shows a page from before a deploy (D-105), and missing
// build scripts answered with a one-time reload (D-125).
import openNext from './.open-next/worker.js';
import { reloadOnMissingScript, revalidateInBrowser } from './lib/security/browser-cache.ts';

export default {
  async fetch(request, env, ctx) {
    // A script an old page asks for that this deploy removed reloads that page once (D-125).
    return reloadOnMissingScript(request, revalidateInBrowser(await openNext.fetch(request, env, ctx)));
  },
};
