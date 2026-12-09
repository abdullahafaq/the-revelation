# Architecture

## At a glance

```mermaid
flowchart LR
  B[Browser] -->|HTML, RSC| W[Next.js on Cloudflare Workers<br/>via OpenNext]
  W -->|our stories, chapters, duas| C[(content/*.json<br/>bundled at build)]
  W -->|cached pages| KV[(KV incremental cache)]
  W -->|client-credentials token| QFC[QF Content API<br/>text · translation · tafsir · search]
  W -->|user token from an encrypted cookie| QFU[QF User APIs<br/>bookmarks · sessions · goals · notes · activity]
  B -->|audio streams directly| CDN[QF audio hosts<br/>download.quranicaudio.com · audio.qurancdn.com]
  B -->|signed out| LS[(localStorage<br/>progress · prefs)]
```

- **No database of our own.** Our content is JSON in the repo. A user's data lives in their Quran ID (QF User APIs), or in `localStorage` when signed out.
- **Secrets stay on the Worker.** The browser never talks to QF's authenticated APIs directly. It calls our `/api/*` routes, which add the tokens.
- **Quran pages are cached, not built up front.** No surah is pre-rendered at build (D-034: the build has no QF keys); each renders on its first visit and is then cached in Workers KV (`dynamicParams = true`). QF lets us keep its content for at most a week, so pages revalidate every 6 days (D-023). `pnpm warm` visits all 114 (plus `/`, `/quran`, `/today`, `/journey` and `/story`) after a deploy, and a daily GitHub Actions job does the same, so judges never hit a cold page.

## Folder structure

```
proxy.ts                  sends reader URLs that can't exist, and the hidden /cached routes, to the 404 page before rendering (D-033, D-036, D-037, D-041, D-042)
app/                      routes only: thin, compose components, no logic
  (marketing)/            the landing page `/`: its own nav and painted footer, no app shell; no loading.tsx (the page is prerendered, and a Suspense skeleton would hide the hero from LCP)
  (app)/                  app shell: nav + gradient footer, loading.tsx, error.tsx; styleguide/ (noindex)
    quran/[surah]/ feelings/ duas/ profile/ wrapped/ welcome/
    cached/quran/[view]/  the Quran index, served as /quran by a next.config rewrite (D-036)
    cached/today/[view]/  Today, served as /today the same way (D-037)
    cached/journey/[view]/ Journey, served as /journey the same way (D-041)
    */loading.tsx         a skeleton for every route
  (story)/                Story, full screen: no nav, tab bar or footer, the same providers, its own layout, loading.tsx and error.tsx (D-042)
    cached/story/[view]/  Story, served as /story by a next.config rewrite (D-042)
  callback/route.ts       Quran ID OAuth redirect (the exact URI registered with QF)
  api/auth/{login,logout}/route.ts
  api/user/*/route.ts     proxies to QF User APIs (validated with zod)
  api/search/route.ts
  api/verses/[surah]/[page]/route.ts   verse pages for the reader and Today's Continue line, never in KV (D-039)
  api/audio/[reciter]/[surah]/route.ts chapter audio + timings, force-dynamic, browser-cached only (D-031)
components/
  ui/                     primitives: Button, GlassPanel, Card, Sheet, Skeleton, Tooltip, Pill …
  layout/                 Logo, Nav, Footer, PaintedHero, PageSkeleton, PageError
  styleguide/             demos for /styleguide only
  landing/                the landing page's sections and bento cards
  reader/                 the surah reader: Reader (the client island), hero, rows, player, Aa, Reading mode, sheet, Moment, end block
  quran/                  the Quran index: QuranIndex (the client island), toolbar, surah and juz tiles, chapter headings, skeleton
  today/                  Today: TodayHero (server; the painting and greeting picked by CSS from html[data-today-period]), TodayPage (the client island), the cards, MiniRoad, skeleton
  journey/                Journey: JourneyPage (the client island), the chrome that needs no geometry, in the first HTML (JourneyHeader, ChapterPanel, OverviewStrip, OrderSwitch), the sideways road (RoadSvg, RoadStops, Signpost, StopCard, RoadHint, JourneyBackdrop), the mobile road (MobileRoad, MobileChapterHead, ChapterChip), MeasureProbes, skeleton
  story/                  Story: StoryPage (the client island), the opener, steps, key ayah and ending screens, the Hijrah map (StoryMap, StoryMapSvg), the painted backdrop, top bar and footer, skeleton
lib/
  qf/                     Quran Foundation clients (server-only): config, env, token, http, errors, schemas (raw QF shapes), types (ours), content (getters), route-params (pure: route segments → integers); user.ts in M5; __fixtures__/ (redacted, D-025)
  content/                loads + validates content/*.json: schemas.ts, one loader per file, references.ts + gaps.ts (used by content:check)
  auth/                   PKCE, state, encrypted session cookie (server-only)
  progress/               one interface, two stores: quranIdStore + localStore
  quran/                  pure helpers: verse keys, revelation order, juz/page maths; meta.json (QF chapter + juz metadata snapshot) + meta.ts; the index's loader (load-index.ts, server-only), the juz-name fetch it shares with Journey (load-juz-names.ts) and view logic (index-view.ts)
  season/                 the Hijri date, Ramadan night and the next 1 Ramadan from Intl's islamic-umalqura calendar (no dependency)
  routes/                 hidden-pages.ts: the pages served through hidden cached routes (quran, today, journey, story), shared by next.config, proxy and warm (D-037, D-041, D-042)
  story/                  Story: the server loader (load-story.ts) and data builder, the 5:3 clause match, the Hijrah map's stages, navigation (the URL's part and step, where Close goes), the pure ayah-clip controller and its hook
  journey/                Journey: the server loader (load-journey.ts) and data builder; pure maths for the road (layout-desk/-mobile, road-shape, strip, label widths, progress, groups, juz, scenes, card placement, view, physics, input) and the road model both roads draw from (road-model.ts); the client hooks (motion, gestures, controls, arrival, mobile road, stop card, order, stage size)
  today/                  Today's rules (period, season, preview, portion, journey, story of the day), the view builder, the pre-paint script, the Continue snippet hook and the server loader
  prepaint/               the one inline <head> script, joining the reader's and Today's pre-paint scripts
  async/                  mapLimit (bounded concurrency for QF calls)
  security/               response headers (CSP etc.) for next.config.ts; qf-hosts.ts (QF audio hosts: CSP + URL checks)
  text/                   html-to-text (QF HTML → plain paragraphs)
  ui/                     pure UI maths: star path, hero fade, progress, sheet gesture, toast queue, the end-of-surah road
  reader/                 the reader's server loader (load-surah.ts), its client hooks (verse pages, recitation, current verse), keyboard map and pre-paint script
  audio/                  recitation timing lookup (verse and word under the playhead)
  goals/                  goal progress maths
  goals/ heatmap/ …       pure logic, each with tests
content/                  everything editable (see docs/CONTENT.md)
public/images/            scenes, calligraphy, surah paintings (WebP)
styles/                   tokens.css (the design system), globals.css (reset, fonts, base)
design/reference/         the locked Claude Design boards (*.dc.html): the visual spec, not production code
scripts/                  content-check.ts, qf-smoke.ts, qf-meta-snapshot.ts, warm.ts (run by Node 26 directly, no build step)
tests/                    e2e/ (Playwright + axe smoke per page); unit tests sit beside their code
```

## Data flow

### Quran content (server)

1. `lib/qf/token.ts` gets a client-credentials token from QF OAuth (granular `content.*` and `search` scopes) and caches the settled token in memory until about 5 minutes before it expires. A pending token request is never shared between requests, because Workers can't settle a promise across requests (D-038).
2. `lib/qf/http.ts` (`qfGet`) adds `x-auth-token` and `x-client-id`, times out after 8 s, retries only 429, 5xx, timeouts and network errors (3 attempts, exponential backoff with jitter, `Retry-After` honoured) and refreshes the token once on a 401. Failures are typed `QfError`s (`kind`, `status`, `path`); nothing logs tokens or response bodies.
3. `lib/qf/content.ts` exposes typed getters: `getChapters()`, `getChapter(n)`, `getChapterInfo(n)`, `getVersesPage(n, { page, translationId })`, `getJuzs()`, `getTafsir(key, tafsirId)`, `getTranslations()`, `getChapterReciters()`, `getChapterAudio(reciterId, n)`, `search(q)`. Responses are parsed with zod (`schemas.ts`) into our own types (`types.ts`); the rest of the app never sees raw QF shapes. Resource ids come from `content/site.json` → `quran`.
4. Surah pages are not pre-rendered (D-034) and are cached in KV on first visit, revalidating every 6 days (D-023). Long surahs load in pages of 50 verses (QF's maximum): the first page is server-rendered, and the rest load as you scroll from `/api/verses/{surah}/{page}`, so Al-Baqarah never ships 286 verses of word data at once. That route is `force-dynamic` and cached in the browser only (a day), never in KV; a QF failure is an uncached 502 (D-039). The reader, the player and Today's Continue line retry a failed API request once, quietly (`lib/async/fetch-retry.ts`). Chapter audio comes from `/api/audio/{reciter}/{surah}`, which is never cached in KV (browser cache only, D-031). The reader sheet's Tafsir and QuranReflect posts load when a tab opens, from `/api/tafsir/{surah}/{ayah}` and `/api/reflect/{surah}/{ayah}/{lessons|reflections}`. Both are `force-dynamic`, cached in the browser only, never in KV (D-035).
5. Tafsir, chapter info and translation HTML is converted to plain paragraphs on the server (`lib/text/html-to-text.ts`: tags, comments and footnote markers stripped). We never render QF HTML. The one `dangerouslySetInnerHTML` is the pre-paint script in the root layout's `<head>` (`lib/prepaint/script.ts`: the reader's theme and sizes and Today's time of day), a constant string we wrote with no request data in it (D-032, D-037).
6. `/quran` is cached like a surah page through a hidden route (D-036): one QF `/chapters` call for names, the 30 juz-name verses (words referenced by `content/juz.json`), and everything else from meta.json and content. Read ticks, Continue and Ramadan are worked out in the browser.
7. `/journey` is cached the same way (D-041), with the same QF calls (`/chapters`, a `QfError` throws; the juz names through the shared `loadJuzNames`, failing soft) plus `content/journey/` and the surah stories. The server renders everything that needs no geometry (header, chapter panel, strip labels) and a CSS-sized road box; the browser measures the labels after `document.fonts.ready`, lays out the road (`lib/journey/layout-*`), reads progress, the order (`?order=mushaf`) and the season, and loads at most the painting in view and the next.
8. `lib/quran/meta.json` is a committed snapshot of QF chapter metadata (ayah counts, place, order, pages, juz, and each juz's surah ranges; no names, never Quran text), written by `pnpm qf:snapshot`. `content:check` bounds-checks every verse key against it and compares our revelation order with QF's.
9. `/story` is cached the same way through its own route group (D-042): one QF `/chapters`, one chapter-reciters list and one verse range per distinct key in `content/story/parts.json`; any `QfError` throws. The page never reads `searchParams`: the browser reads `?part=&step=` in a layout effect, writes it with `replaceState`, and loads at most the painting in view and the next. The ending's clause of 5:3 is picked from QF's words by `keyAyahWords` and `keyAyahSentence`, with a whole-verse fallback.

### Quran Foundation endpoints (checked against api-docs.quran.foundation and the live API, 8 Dec 2026)

| What                 | Request                                                                                                                               | Notes                                                                                                                                                                                                                                                                              |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Token                | `POST https://oauth2.quran.foundation/oauth2/token`                                                                                   | `grant_type=client_credentials`, HTTP Basic client id/secret, form body, `scope=content.quran.read content.translations.read content.tafsirs.read content.audio.read content.reflections.read search` (the legacy `content` scope is refused). `expires_in` 3600, no refresh token |
| Every API call       | host `https://apis.quran.foundation`                                                                                                  | headers `x-auth-token: <token>`, `x-client-id: <id>` (not Bearer). Errors are `{ message, type, success: false }`; no rate-limit headers are documented                                                                                                                            |
| Chapters             | `GET /content/api/v4/chapters`, `/chapters/{n}`                                                                                       | `verses_count`, `revelation_place`, `revelation_order`, `bismillah_pre`, `pages: [first, last]`                                                                                                                                                                                    |
| Chapter info         | `GET /content/api/v4/chapters/{n}/info?language=en`                                                                                   | HTML `text`; `chapter_info` can be null                                                                                                                                                                                                                                            |
| Verses               | `GET /content/api/v4/verses/by_chapter/{n}?words=true&word_fields=text_uthmani&fields=text_uthmani&translations=20&per_page=50&page=` | `per_page` max 50; `pagination.next_page` is null on the last page; words include an `end` marker (dropped) and a relative `audio_url`                                                                                                                                             |
| Translations         | `GET /content/api/v4/resources/translations?language=en`                                                                              | **20 = Saheeh International**                                                                                                                                                                                                                                                      |
| Tafsir               | `GET /content/api/v4/tafsirs/169/by_ayah/{key}`                                                                                       | **169 = Ibn Kathir (Abridged), English** (slug `en-tafisr-ibn-kathir`); one passage covers several ayahs (`verses` lists them)                                                                                                                                                     |
| Reciters             | `GET /content/api/v4/resources/chapter_reciters`                                                                                      | chapter-reciter ids (not `/resources/recitations` ids). **174 = Yasser ad-Dussary** (our default)                                                                                                                                                                                  |
| Chapter audio        | `GET /content/api/v4/chapter_recitations/{reciterId}/{n}?segments=true`                                                               | `audio_url` on `download.quranicaudio.com`; `timestamps[].segments` = `[word, startMs, endMs]`. All 21 chapter reciters have word segments (checked on surah 1, 8 Dec). Some timings don't fit their file: Ad-Dussary's `qdc` files are trimmed by 3 s (D-033; `timingsMatchFile`) |
| Juz                  | `GET /content/api/v4/juzs`                                                                                                            | snapshotted into meta.json (D-036); `verse_mapping` per juz (QF repeats some entries; deduplicated)                                                                                                                                                                                |
| Search               | `GET /search/api/v1/search?mode=quick&query=&get_text=1&highlight=1&translation_ids=20`                                               | a separate API; `search` scope; matches arrive in `navigation` and `verses`, merged by key                                                                                                                                                                                         |
| Reflections          | `GET /quran-reflect/v1/posts/feed?filter[references][0][chapterId]=&…[from]=&…[to]=&filter[postTypeIds]=1`                            | `content.reflections.read` works with our client credentials (`postTypeIds` 1 reflections, 2 lessons); `languages=2` is English; we show only `reviewStatus` 1 (reviewed) or `verified` posts, and build links from the id (D-035); `posts/by-verse` needs a user token            |
| Word audio (browser) | `https://audio.qurancdn.com/{audio_url}`                                                                                              | public files, no token                                                                                                                                                                                                                                                             |
| Fonts (M3)           | `https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2` (QF's `sura_names.woff2` was tried, D-030)  | bundled in `app/fonts/` (D-029) with credit "Quran fonts provided by Quran Foundation" while our developer account is active                                                                                                                                                       |

`api.quran.com` and `api.qurancdn.com` were deprecated on 1 Dec 2026; never use them. Prelive (`apis-prelive`, `prelive-oauth2`) only serves surahs 1–2 and is not used.

### Our content (build)

`lib/content` imports `content/*.json`, validates it with zod, and exposes getters (`getSurahStory(68)`, `getImage('scene.hira-night')`, `copy('footer.backToTop')`). Surah and feeling files are loaded with templated dynamic imports, so each is its own small module. A schema failure fails `pnpm content:check` and the build, never at runtime. Client components never import `lib/content` (it would ship zod and the copy file): a server parent passes them the strings they need.

### User data

`lib/progress` defines one async `ProgressStore` interface: bookmarks, last reading session, notes, surahs read, goal (read-only for now), reader prefs and seen moments. Components reach it through `useProgress()` from `ProgressProvider`, mounted in the `(app)` layout.

- **Shipped (M3), signed out:** `createLocalStore(storage)`. Versioned keys (`rv:v1:<name>`, listed in `PROGRESS_KEYS`), each parsed with a zod schema. Invalid or corrupt data falls back to the default and never throws. Prefs are clamped (Arabic 26–48 in steps of 2, translation 15–26) and stored as a plain JSON object so the pre-paint theme script can read them raw. If `localStorage` is missing or a write fails (quota, private mode), values live in memory for the session. Prefs and progress only, never tokens.
- **Server render:** the provider hands out an in-memory store until it mounts, then swaps in the `localStorage` one, so nothing touches `window` during SSR or hydration.
- **Planned (M5), signed in:** `quranIdStore` implements the same interface through our `/api/user/*` routes, which call the QF User APIs with the user's token. On sign-in, local progress is offered for sync once.

### Quran ID sign-in (OAuth 2.0 + OIDC, confidential client)

1. `/api/auth/login` creates `state`, a `nonce` and a PKCE verifier, stores them in a short-lived httpOnly cookie, and redirects to QF.
2. `/callback` checks `state`, exchanges the code (with the client secret, server-side), checks the ID token's nonce, and stores the tokens in an **encrypted, httpOnly, Secure, SameSite=Lax** session cookie (AES-GCM with `SESSION_SECRET`).
3. `/api/user/*` decrypts the cookie, refreshes the access token when needed, calls QF, and returns only the fields the UI needs.
4. `/api/auth/logout` clears the cookie.

Scopes granted: `openid offline_access profile bookmark reading_session goal note activity_day preference app_state search sync` (`offline_access` is what returns a refresh token; confirmed in the QF console, 10 Dec).

## Environments and config

| Name                               | Where                                                | Notes                                  |
| ---------------------------------- | ---------------------------------------------------- | -------------------------------------- |
| `QF_CLIENT_ID`, `QF_CLIENT_SECRET` | `.dev.vars` locally, `wrangler secret` in production | server only                            |
| `SESSION_SECRET`                   | same                                                 | 32 random bytes                        |
| `QF_ENV`                           | `wrangler.jsonc` vars                                | `production` (QF access granted 8 Dec) |
| `APP_URL`                          | `wrangler.jsonc` vars                                | `https://quranrevelation.org`          |

QF endpoints: see "Quran Foundation endpoints" above. User APIs (M5) are at `https://apis.quran.foundation/auth/v1`. In the app, `lib/qf/env.ts` reads the credentials from `getCloudflareContext()` (`.dev.vars` under `pnpm dev`, secrets on Workers); scripts load `.dev.vars` themselves (D-024). `bindings.d.ts` types our secrets on `CloudflareEnv`.

Scripts: `pnpm qf:smoke` (live check of the client, prints counts only; `--record` refreshes the redacted fixtures), `pnpm qf:snapshot` (rewrites `lib/quran/meta.json`), `pnpm warm [origin]`.

Redirect URIs registered with QF: `http://localhost:3000/callback` and `https://quranrevelation.org/callback`.

## Deployment

- `pnpm run deploy` = `opennextjs-cloudflare build && opennextjs-cloudflare deploy`, run by the owner from `main`, then `pnpm warm`.
- The app is built with webpack (`next build --webpack`), not Turbopack, for the Worker bundle (D-039).
- Stale pages re-render through OpenNext's memory queue (`open-next.config.ts`, the `WORKER_SELF_REFERENCE` binding); `.github/workflows/warm.yml` visits every page daily (D-023).
- `quranrevelation.org` is a Workers Custom Domain on the Workers Paid plan (D-040): 30 s of CPU per request instead of the free plan's 10 ms, a 10 MiB Worker, and KV writes billed per million instead of capped at 1,000 a day.
- Images are pre-sized WebP with `images.unoptimized` (no image optimisation service).

## Performance budget

LCP under 2.5s on 4G for `/` and `/quran/1` (on `/` the first visit is the exception, by choice: Chrome ignores the full-screen still as a background, so the LCP is اقرأ when the opening reveals it, D-028) · JS per route under 150 KB gzipped (Motion loaded only where used) · hero paintings served as AVIF/WebP with explicit sizes · audio never preloaded until play.
