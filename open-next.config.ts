import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import kvIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache';

// Rendered surah pages are cached in Workers KV so each is built once, then served from cache (D-015, D-018).
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
});
