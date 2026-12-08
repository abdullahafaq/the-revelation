import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
import type { NextConfig } from 'next';
import { securityHeaders } from './lib/security/headers.ts';

const dev = process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  // Images are pre-sized WebP; Workers has no Next.js image optimiser (ARCHITECTURE.md).
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders({ dev }) },
      // The styleguide is for us, not for search engines.
      { source: '/styleguide', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};

export default nextConfig;

// Gives `next dev` access to Cloudflare bindings (R2, secrets) through Wrangler.
initOpenNextCloudflareForDev();
