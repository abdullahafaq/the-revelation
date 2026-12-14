// The landing page's film (D-176), from YouTube's no-cookie host and only once it is played.

const HOST = 'https://www.youtube-nocookie.com';

export const YOUTUBE_HOSTS = { 'frame-src': [HOST] } as const;

export function filmEmbedUrl(id: string): string {
  return `${HOST}/embed/${encodeURIComponent(id)}?autoplay=1&rel=0&playsinline=1`;
}
