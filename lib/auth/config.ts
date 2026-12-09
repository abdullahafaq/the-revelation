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
export const USER_SCOPES = 'openid offline_access bookmark reading_session goal note activity_day preference';

/** The mushaf our ayah bookmarks are saved against. Placeholder: Task 4 confirms quran.com web's default. */
export const QF_MUSHAF_ID = 1;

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
