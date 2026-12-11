import 'server-only';

// From QF's OpenID discovery document, checked 10 Dec 2026. Discovery names quran.com for the
// authorize page and quran.foundation for everything else.
const QF_AUTHORIZE_ORIGIN = 'https://oauth2.quran.com';
const QF_AUTH_ORIGIN = 'https://oauth2.quran.foundation';
const QF_USER_API_ORIGIN = 'https://apis.quran.foundation';
const USER_API_PATH = '/auth/v1';

/**
 * `offline_access` is what makes QF issue a refresh token. `profile` isn't in discovery's
 * `scopes_supported`; the first name comes from the ID token anyway.
 */
export const USER_SCOPES =
  'openid offline_access bookmark reading_session goal note activity_day preference collection';

/**
 * The mushaf our ayah bookmarks are saved against: 2 (QCFV1), the one quran.com web uses by
 * default. Its default reader font is `QuranFont.MadaniV1` (src/redux/defaultSettings/defaultSettings.ts),
 * and `QuranFontMushaf` maps MadaniV1 to `Mushaf.QCFV1 = 2` (types/QuranReader.ts), both in
 * https://github.com/quran/quran.com-frontend-next (production branch, read 10 Dec 2026).
 * Bookmarks are per mushaf on QF, so this must match for them to show on quran.com.
 */
export const QF_MUSHAF_ID = 2;

interface AuthEndpoints {
  authorize: string;
  token: string;
  revoke: string;
  jwks: string;
  /** Every issuer an ID token may name; trailing slashes are ignored when comparing. */
  issuer: string[];
  userApi: string;
}

/** The e2e mock's origin, honoured only outside production so a deploy can never be pointed elsewhere. */
function override(name: 'QF_AUTH_ORIGIN' | 'QF_USER_API_ORIGIN'): string | undefined {
  if (process.env.NODE_ENV === 'production') return undefined;
  const value = process.env[name];
  return value ? new URL(value).origin : undefined;
}

export function authEndpoints(): AuthEndpoints {
  const mockAuth = override('QF_AUTH_ORIGIN');
  const auth = mockAuth ?? QF_AUTH_ORIGIN;
  return {
    authorize: `${mockAuth ?? QF_AUTHORIZE_ORIGIN}/oauth2/auth`,
    token: `${auth}/oauth2/token`,
    revoke: `${auth}/oauth2/revoke`,
    jwks: `${auth}/.well-known/jwks.json`,
    issuer: mockAuth ? [QF_AUTH_ORIGIN, mockAuth] : [QF_AUTH_ORIGIN],
    userApi: `${override('QF_USER_API_ORIGIN') ?? QF_USER_API_ORIGIN}${USER_API_PATH}`,
  };
}
