import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Images are pre-sized WebP; Workers has no Next.js image optimiser (ARCHITECTURE.md).
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
};

export default nextConfig;

// Gives `next dev` access to Cloudflare bindings (R2, secrets) through Wrangler.
initOpenNextCloudflareForDev();
