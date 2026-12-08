# Architecture

## At a glance

```mermaid
flowchart LR
  B[Browser] -->|HTML, RSC| W[Next.js on Cloudflare Workers<br/>via OpenNext]
  W -->|our stories, chapters, duas| C[(content/*.json<br/>bundled at build)]
  W -->|cached pages| KV[(KV incremental cache)]
  W -->|client-credentials token| QFC[QF Content API<br/>text · translation · tafsir · search]
  W -->|user token from an encrypted cookie| QFU[QF User APIs<br/>bookmarks · sessions · goals · notes · activity]
  B -->|audio streams directly| CDN[QF audio CDN]
  B -->|signed out| LS[(localStorage<br/>progress · prefs)]
```

- **No database of our own.** Our content is JSON in the repo. A user's data lives in their Quran ID (QF User APIs), or in `localStorage` when signed out.
- **Secrets stay on the Worker.** The browser never talks to QF's authenticated APIs directly. It calls our `/api/*` routes, which add the tokens.
- **Quran pages are cached, not all built up front.** A short list of surahs (`content/site.json` → `prerenderSurahs`) is pre-rendered at build; every other surah renders on its first visit and is then cached in Workers KV for good (`dynamicParams = true`, `revalidate = false`). `pnpm warm` visits all 114 after a deploy, so judges never hit a cold page.

## Folder structure

```
app/                      routes only: thin, compose components, no logic
  (marketing)/page.tsx    landing (M2; until then (app)/page.tsx is a placeholder home in the shell)
  (app)/                  app shell: nav + gradient footer, loading.tsx, error.tsx; styleguide/ (noindex)
    today/ quran/ quran/[surah]/ journey/ story/ feelings/ duas/ profile/ wrapped/ welcome/
    */loading.tsx         a skeleton for every route
  callback/route.ts       Quran ID OAuth redirect (the exact URI registered with QF)
  api/auth/{login,logout}/route.ts
  api/user/*/route.ts     proxies to QF User APIs (validated with zod)
  api/search/route.ts
components/
  ui/                     primitives: Button, GlassPanel, Card, Sheet, Skeleton, Tooltip, Pill …
  layout/                 Logo, Nav, Footer, PaintedHero, PageSkeleton, PageError (ReaderBar in M3)
  styleguide/             demos for /styleguide only
  reader/ journey/ …      feature components, one per file, with a .module.css beside each
lib/
  qf/                     Quran Foundation clients (server-only): token.ts, content.ts, user.ts, types.ts
  content/                loads + validates content/*.json: schemas.ts, one loader per file, references.ts + gaps.ts (used by content:check)
  auth/                   PKCE, state, encrypted session cookie (server-only)
  progress/               one interface, two stores: quranIdStore + localStore
  quran/                  pure helpers: verse keys, revelation order, juz/page maths
  security/               response headers (CSP etc.) for next.config.ts
  ui/                     pure UI maths: star path, hero fade, progress, sheet gesture, toast queue
  goals/ heatmap/ …       pure logic, each with tests
content/                  everything editable (see docs/CONTENT.md)
public/images/            scenes, calligraphy, surah paintings (WebP)
styles/                   tokens.css (the design system), globals.css (reset, fonts, base)
design/reference/         the locked Claude Design boards (*.dc.html): the visual spec, not production code
scripts/                  content-check.ts (run by Node 26 directly, no build step), qf-meta-snapshot.ts (M2)
tests/                    e2e/ (Playwright + axe smoke per page); unit tests sit beside their code
```

## Data flow

### Quran content (server)

1. `lib/qf/token.ts` gets a client-credentials token from QF OAuth and caches it in memory until about 5 minutes before it expires.
2. `lib/qf/content.ts` exposes typed getters: `getChapter(n)`, `getVerses(n, { translation, words: true })`, `getTafsir(key)`, `getRecitation(n, reciter)`, `search(q)`. Responses are parsed with zod into our own types, and the rest of the app never sees raw QF shapes.
3. Surah pages use `generateStaticParams` for the pre-render list only, and are cached in KV on first visit. Long surahs load in pages of about 50 verses: the first page is server-rendered, and the rest load as you scroll, so Al-Baqarah never ships 286 verses of word data at once. Tafsir is fetched on demand through a route handler and cached.
4. Tafsir HTML is converted to plain paragraphs on the server (all tags stripped). We never render QF HTML, so there is no `dangerouslySetInnerHTML` anywhere.

### Our content (build)

`lib/content` imports `content/*.json`, validates it with zod, and exposes getters (`getSurahStory(68)`, `getImage('scene.hira-night')`, `copy('footer.backToTop')`). Surah and feeling files are loaded with templated dynamic imports, so each is its own small module. A schema failure fails `pnpm content:check` and the build, never at runtime. Client components never import `lib/content` (it would ship zod and the copy file): a server parent passes them the strings they need.

### User data

`lib/progress` defines one interface (`getBookmarks`, `toggleBookmark`, `saveSession`, `getGoal`, `getActivity` …) with two stores:

- **Signed out:** `localStore` (versioned `localStorage` keys, prefs and progress only, never tokens).
- **Signed in:** `quranIdStore` calls our `/api/user/*` routes, and they call the QF User APIs with the user's token.
  On sign-in, local progress is offered for sync once.

### Quran ID sign-in (OAuth 2.0 + OIDC, confidential client)

1. `/api/auth/login` creates `state`, a `nonce` and a PKCE verifier, stores them in a short-lived httpOnly cookie, and redirects to QF.
2. `/callback` checks `state`, exchanges the code (with the client secret, server-side), checks the ID token's nonce, and stores the tokens in an **encrypted, httpOnly, Secure, SameSite=Lax** session cookie (AES-GCM with `SESSION_SECRET`).
3. `/api/user/*` decrypts the cookie, refreshes the access token when needed, calls QF, and returns only the fields the UI needs.
4. `/api/auth/logout` clears the cookie.

Scopes granted: `openid profile bookmark reading_session goal note activity_day preference app_state search sync`.

## Environments and config

| Name                               | Where                                                | Notes                                  |
| ---------------------------------- | ---------------------------------------------------- | -------------------------------------- |
| `QF_CLIENT_ID`, `QF_CLIENT_SECRET` | `.dev.vars` locally, `wrangler secret` in production | server only                            |
| `SESSION_SECRET`                   | same                                                 | 32 random bytes                        |
| `QF_ENV`                           | `wrangler.jsonc` vars                                | `production` (QF access granted 8 Dec) |
| `APP_URL`                          | `wrangler.jsonc` vars                                | `https://quranrevelation.org`          |

QF endpoints (check against the QF docs while building M2): auth at `https://oauth2.quran.foundation`, Content API at `https://apis.quran.foundation/content/api/v4`, User APIs at `https://apis.quran.foundation/auth/v1`. Requests send `x-auth-token` and `x-client-id`.

Redirect URIs registered with QF: `http://localhost:3000/callback` and `https://quranrevelation.org/callback`.

## Deployment

- `pnpm run deploy` = `opennextjs-cloudflare build && opennextjs-cloudflare deploy`, run by the owner from `main`.
- `quranrevelation.org` is a Workers Custom Domain. The free plan allows a 3 MiB Worker; switch to Workers Paid (10 MiB) if the bundle grows past that.
- Images are pre-sized WebP with `images.unoptimized` (no image optimisation service).

## Performance budget

LCP under 2.5s on 4G for `/` and `/quran/1` · JS per route under 150 KB gzipped (Motion loaded only where used) · hero paintings served as AVIF/WebP with explicit sizes · audio never preloaded until play.
