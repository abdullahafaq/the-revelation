import { initOpenNextCloudflareForDev } from '@opennextjs/cloudflare';
import type { NextConfig } from 'next';
import { HIDDEN_PAGES, type HiddenPage, hiddenPath } from './lib/routes/hidden-pages.ts';
import { GOOGLE_TAG_HOSTS } from './lib/security/google-tag.ts';
import { securityHeaders } from './lib/security/headers.ts';
import { QF_AUDIO_HOSTS } from './lib/security/qf-hosts.ts';
import { TILAWA_HOSTS } from './lib/security/tilawa-hosts.ts';
import { YOUTUBE_HOSTS } from './lib/security/youtube.ts';

const dev = process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  // Tilawa imports onnxruntime-web's "all" build, whose WebGPU runtime (28 MB .wasm) is over the Workers
  // 25 MiB asset limit and that Tilawa never uses: it runs on the WASM backend only. The WASM-only
  // build loads exactly the two files self-hosted in public/ort (D-116).
  // `next build --webpack` (the production build) needs the same alias, or the 27 MiB WebGPU .wasm ships.
  turbopack: { resolveAlias: { 'onnxruntime-web/all': 'onnxruntime-web/wasm' } },
  webpack: (config) => {
    config.resolve.alias = { ...config.resolve.alias, 'onnxruntime-web/all$': 'onnxruntime-web/wasm' };
    return config;
  },
  // Images are pre-sized WebP; Workers has no Next.js image optimiser (ARCHITECTURE.md).
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  // A plain array is afterFiles: it runs after the proxy, so proxy.ts sees `/quran`, never the hidden path (D-036).
  async rewrites() {
    return (Object.keys(HIDDEN_PAGES) as HiddenPage[]).map((page) => ({
      source: HIDDEN_PAGES[page],
      destination: hiddenPath(page),
    }));
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders({
          dev,
          // Recitations stream straight from QF's audio hosts; every other QF call is server-side.
          // Google Tag Manager and GA4 need their script, beacon and pixel hosts (D-080).
          // Tilawa's on-device model falls back to tilawa.dev when our own copy fails (D-110, D-169).
          allow: {
            'media-src': [...QF_AUDIO_HOSTS],
            'script-src': [...GOOGLE_TAG_HOSTS['script-src'], ...TILAWA_HOSTS['script-src']],
            'img-src': [...GOOGLE_TAG_HOSTS['img-src']],
            // The landing page's film plays from YouTube's no-cookie host (D-176).
            'frame-src': [...YOUTUBE_HOSTS['frame-src']],
            'connect-src': [...GOOGLE_TAG_HOSTS['connect-src'], ...TILAWA_HOSTS['connect-src']],
          },
        }),
      },
      // The styleguide and OAuth callback are not for search engines.
      { source: '/styleguide/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
      { source: '/callback', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }] },
    ];
  },
};

export default nextConfig;

// Gives `next dev` access to Cloudflare bindings (R2, secrets) through Wrangler.
initOpenNextCloudflareForDev();
