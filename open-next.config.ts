import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import kvIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/kv-incremental-cache';
import memoryQueue from '@opennextjs/cloudflare/overrides/queue/memory-queue';

// Rendered pages are cached in Workers KV (D-015, D-018) and revalidate every 6 days, because QF
// lets us keep its content for at most a week (D-023). The memory queue re-renders a stale page
// through the WORKER_SELF_REFERENCE binding while the cached copy is served.
export default defineCloudflareConfig({
  incrementalCache: kvIncrementalCache,
  queue: memoryQueue,
});
