# Security

quranrevelation.org reads Quran content from the Quran Foundation and, if you sign in with Quran ID, your bookmarks, reading progress, goals and notes. It has no database of its own and stores no passwords. Email addresses left in the footer go to Resend, which sends the updates.

## Reporting a problem

Please use GitHub's **private vulnerability reporting** (Security tab → "Report a vulnerability"). Don't open a public issue.

## Threat model

| Threat                                       | Control                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leaked API secret                            | QF credentials only in `.dev.vars` (git-ignored) and Cloudflare secrets; read only in `server-only` modules; never `NEXT_PUBLIC_`; gitleaks before each push; GitHub secret scanning + push protection on; Claude Code is denied reads of `.dev.vars` and `.env*`                                                                                                                         |
| Stolen session                               | Tokens only in `rv_session`: AES-GCM sealed, `HttpOnly`, `Secure` on https, `SameSite=Lax`, `Path=/`, `Max-Age` of the refresh token (30 days); never in `localStorage`, a URL or client code. Access tokens last about an hour and are refreshed on the server; refresh tokens rotate, so a stolen old one fails. Sign-out revokes the refresh token at QF and clears the cookie (D-043) |
| OAuth attacks (CSRF, code injection, replay) | Authorization code + PKCE (S256), `state` (constant-time compare) and `nonce` checked, the ID token's RS256 signature, `iss`, `aud` and `exp` checked against QF's JWKS, the sealed `rv_login` cookie cleared on use (QF's codes are single-use too), `next` limited to same-site paths, exact redirect URIs registered with QF                                                           |
| CSRF on our API                              | Every write (`POST`, `PUT`, `DELETE` on `/api/user/*`, and `/api/auth/logout`) needs `Origin` equal to our own origin and `content-type: application/json`, else a 403 with no QF call (`isAllowedWrite`); `SameSite=Lax` cookies; every auth and user answer is `private, no-store`                                                                                                      |
| XSS                                          | React escaping; no `dangerouslySetInnerHTML`, `innerHTML` or `eval` anywhere; QF tafsir HTML stripped to text on the server; URLs validated with zod (`https:` only, host allowlist)                                                                                                                                                                                                      |
| Injection through our API                    | Every route handler parses input with zod (canonical verse keys inside the surah, notes of 6 to 10,000 characters, bodies capped at 48 KB, time zones and day ranges checked) and returns only the fields the UI needs                                                                                                                                                                    |
| Newsletter signup abuse                      | `/api/newsletter` takes JSON from our own origin only, five tries a minute per reader, a hidden field for bots, and the same answer whether or not the address is on the list; addresses are never logged or stored by us (D-175)                                                                                                                                                         |
| Abuse / scraping of our proxies              | A Cloudflare rate-limiting rule on `/api/*`; QF responses cached                                                                                                                                                                                                                                                                                                                          |
| Clickjacking, sniffing, leaks                | Headers on every response: CSP (`frame-ancestors 'none'`; `media-src` allows only QF's audio hosts `download.quranicaudio.com` and `audio.qurancdn.com`; every other QF call is server-side), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy`                                                             |
| Malicious package                            | Small dependency list, exact versions, frozen lockfile, `pnpm audit` in CI, Dependabot with a 7-day cooldown, install scripts blocked by default                                                                                                                                                                                                                                          |
| Hijacked CI                                  | Actions pinned by commit SHA; `permissions: contents: read`; no secrets in CI (deploys run from the owner's machine)                                                                                                                                                                                                                                                                      |

## Rules for code

1. Server-only modules (`lib/qf/*`, `lib/auth/*`) start with `import 'server-only'`. Client code reaches Quran ID only through `/api/auth/*` and `/api/user/*`.
2. Never log tokens, cookies, authorization codes, request bodies or QF responses. `QfError` messages carry only the kind, status and path. Outside production, a reply that breaks its schema also logs where and how (`data.progress: invalid_type`), never a value. Tokens never go in client code, URLs or `localStorage`; the `code` appears only in QF's redirect to `/callback`, which never forwards it.
3. Never add `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` or string `setTimeout` (exception: the constant pre-paint script in `app/layout.tsx`, D-032/D-037, and JSON-LD built from our own content, with `<` escaped, D-076).
4. External links use `rel="noopener noreferrer"`.
5. `localStorage` holds preferences and signed-out progress only, under versioned keys.
6. A new dependency needs the owner's OK and a line in `docs/DECISIONS.md`.

## Quran ID

- **Scopes requested:** `openid offline_access bookmark reading_session goal note activity_day preference`. `offline_access` gives the refresh token, so a reader stays signed in; the rest are the data we read and write for that reader (bookmarks, Continue, notes, the goal, preferences, and activity days: the ayahs read here and the time spent, D-163). We don't ask for search, collections or sync.
- **Revocation:** signing out revokes the refresh token at QF (best effort, 3 s) and clears our cookie. It doesn't sign the reader out of Quran ID itself.
- **`rv_flash`** is the one cookie JavaScript can read. It holds `signed-in` or `failed`, lasts 60 s and carries no data; it only tells the page which toast to show.
- **A QF outage is not a sign-out.** The session is kept while its access token is valid, and a refused refresh leaves the cookie alone, since another tab may hold the rotated token.
- Details and rejected options are in D-043 and D-044 in `docs/DECISIONS.md`.

## Known trade-off

The CSP allows `'unsafe-inline'` for scripts, because per-request nonces force dynamic rendering and would turn off caching of the surah pages. Everything else in the CSP is strict. See D-012 in `docs/DECISIONS.md`.

Google Tag Manager (D-080) adds Google's tag and analytics hosts to `script-src`, `img-src` and `connect-src`. Publish access to the GTM container is publish access to script on the site, so the container stays owner-only.
