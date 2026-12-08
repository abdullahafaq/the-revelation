import 'server-only';

// Production hosts, checked against api-docs.quran.foundation on 8 Dec 2026 (docs/ARCHITECTURE.md).
// api.quran.com and api.qurancdn.com were deprecated on 1 Dec 2026: never use them.
export const QF_TOKEN_URL = 'https://oauth2.quran.foundation/oauth2/token';
export const QF_API_HOST = 'https://apis.quran.foundation';
export const QF_CONTENT_PATH = '/content/api/v4';
export const QF_SEARCH_PATH = '/search/api/v1';

/**
 * Our client is granted granular scopes only; the legacy `content` scope is refused. Reflections
 * and search are included so M3/M5 can use them without a second token.
 */
export const QF_SCOPES = [
  'content.quran.read',
  'content.translations.read',
  'content.tafsirs.read',
  'content.audio.read',
  'content.reflections.read',
  'search',
].join(' ');
