import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'The Revelation',
    short_name: 'Revelation',
    description: 'The Quran, as it unfolded.',
    start_url: '/',
    display: 'standalone',
    theme_color: '#0b0d1e',
    background_color: '#0b0d1e',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
