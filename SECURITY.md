# Security

quranrevelation.org reads Quran content from the Quran Foundation and, if you sign in with Quran ID, your bookmarks, reading progress, goals and notes. It has no database of its own and stores no passwords.

## Reporting a problem

Please use GitHub's **private vulnerability reporting** (Security tab → "Report a vulnerability"). Don't open a public issue.

## Threat model

| Threat                                       | Control                                                                                                                                                                                                                                                                                                                       |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leaked API secret                            | QF credentials only in `.dev.vars` (git-ignored) and Cloudflare secrets; read only in `server-only` modules; never `NEXT_PUBLIC_`; gitleaks before each push; GitHub secret scanning + push protection on; Claude Code is denied reads of `.dev.vars` and `.env*`                                                             |
| Stolen session                               | Tokens only in an AES-GCM encrypted, httpOnly, Secure, SameSite=Lax cookie; never in `localStorage`; short access tokens, refreshed on the server; logout clears it                                                                                                                                                           |
| OAuth attacks (CSRF, code injection, replay) | Authorization code + PKCE (S256), `state` and `nonce` checked, exact redirect URIs registered with QF                                                                                                                                                                                                                         |
| CSRF on our API                              | Mutating `/api/*` routes require same-origin `Origin` and a JSON content type; SameSite cookies                                                                                                                                                                                                                               |
| XSS                                          | React escaping; no `dangerouslySetInnerHTML`, `innerHTML` or `eval` anywhere; QF tafsir HTML stripped to text on the server; URLs validated with zod (`https:` only, host allowlist)                                                                                                                                          |
| Injection through our API                    | Every route handler parses input with zod (verse keys, ids, lengths) and returns only the fields the UI needs                                                                                                                                                                                                                 |
| Abuse / scraping of our proxies              | A Cloudflare rate-limiting rule on `/api/*`; QF responses cached                                                                                                                                                                                                                                                              |
| Clickjacking, sniffing, leaks                | Headers on every response: CSP (`frame-ancestors 'none'`; `media-src` allows only QF's audio hosts `download.quranicaudio.com` and `audio.qurancdn.com`; every other QF call is server-side), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, a restrictive `Permissions-Policy` |
| Malicious package                            | Small dependency list, exact versions, frozen lockfile, `pnpm audit` in CI, Dependabot with a 7-day cooldown, install scripts blocked by default                                                                                                                                                                              |
| Hijacked CI                                  | Actions pinned by commit SHA; `permissions: contents: read`; no secrets in CI (deploys run from the owner's machine)                                                                                                                                                                                                          |

## Rules for code

1. Server-only modules (`lib/qf/*`, `lib/auth/*`) start with `import 'server-only'`.
2. Never log tokens, cookies, request bodies or QF responses. `QfError` messages carry only the kind, status and path.
3. Never add `dangerouslySetInnerHTML`, `innerHTML`, `eval`, `new Function` or string `setTimeout`.
4. External links use `rel="noopener noreferrer"`.
5. `localStorage` holds preferences and signed-out progress only, under versioned keys.
6. A new dependency needs the owner's OK and a line in `docs/DECISIONS.md`.

## Known trade-off

The CSP allows `'unsafe-inline'` for scripts, because per-request nonces force dynamic rendering and would turn off caching of the surah pages. Everything else in the CSP is strict. See D-012 in `docs/DECISIONS.md`.
