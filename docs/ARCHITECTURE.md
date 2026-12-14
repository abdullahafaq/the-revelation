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
- **Quran pages are cached, not built up front.** No surah is pre-rendered at build (D-034: the build has no QF keys); each renders on its first visit and is then cached in Workers KV (`dynamicParams = true`). QF lets us keep its content for at most a week, so pages revalidate every 6 days (D-023). `pnpm warm` visits all 114 (plus `/`, `/quran`, `/today`, `/journey`, `/story`, `/duas` and every `/feelings/<slug>`) after a deploy, and a daily GitHub Actions job does the same, so judges never hit a cold page.

## Folder structure

```
proxy.ts                  sends reader URLs that can't exist, and the hidden /cached routes, to the 404 page before rendering (D-033, D-036, D-037, D-041, D-042)
app/                      routes only: thin, compose components, no logic
  (marketing)/            the landing page `/`: its own nav and painted footer, no app shell; no loading.tsx (the page is prerendered, and a Suspense skeleton would hide the hero from LCP)
  (app)/                  app shell: nav + gradient footer, loading.tsx, error.tsx; styleguide/ (noindex)
    quran/[surah]/ feelings/ duas/ wrapped/
    cached/quran/[view]/  the Quran index, served as /quran by a next.config rewrite (D-036)
    cached/today/[view]/  Today, served as /today the same way (D-037)
    cached/journey/[view]/ Journey, served as /journey the same way (D-041)
    cached/profile/[view]/ Profile, served as /profile the same way; the tab is the URL hash (D-055)
    */loading.tsx         a skeleton for every route
  (story)/                Story, full screen: no nav, tab bar or footer, the same providers, its own layout, loading.tsx and error.tsx (D-042)
    cached/story/[view]/  Story, served as /story by a next.config rewrite (D-042)
    cached/feelings/[view]/ the feelings grid, served as /feelings the same way (D-046)
    feelings/[slug]/      one feeling, cached like a surah page; proxy.ts 404s unlisted slugs (D-046)
    cached/duas/[view]/   the duas, served as /duas the same way; one dua is `/duas#<id>`, shown client-side (D-047)
  (welcome)/              /welcome, full screen like (story): no nav or footer, the same providers, its own loading.tsx and error.tsx; static, revalidated hourly for two QF surah names (D-101, D-104)
  (search)/               /search no-JS fallback: shares (app)'s shell without loading.tsx so complete HTML streams without JS (D-065)
  recite/                 Recite, Practise (`practise/`) and the mushaf (`mushaf/`): dynamic, because links carry a passage or a page (D-170)
  callback/route.ts       Quran ID OAuth redirect (the exact URI registered with QF)
  api/auth/{login,logout,me}/route.ts   sign in, sign out (revokes), who is signed in (refreshes early)
  api/user/{bookmarks,reading-session,notes,notes/all,goal,activity-days,preferences}/route.ts   proxies to the QF User API through withUser (validated with zod, D-044)
  api/search/route.ts         QF Search API word lookup (force-dynamic, 5 min public browser cache, never KV, D-065)
  api/search/chapters/route.ts QF Content /chapters names for the palette (force-dynamic, 1 day browser cache, D-065)
  api/verses/[surah]/[page]/route.ts   verse pages for the reader and Today's Continue line, never in KV (D-039)
  api/audio/[reciter]/[surah]/route.ts chapter audio + timings, force-dynamic, browser-cached only (D-031)
components/
  account/                the nav badge, the /profile account row, the sync sheet and the account toasts
  profile/                Profile: ProfilePage (the tabs from the hash), the hero, Overview (road, stats, chapters, this week, latest reflection), Journal, Bookmarks, Settings (prefs, GoalSetting and its months stepper, preview links, the delete sheet), skeletons (D-055 to D-058)
  ui/                     primitives: Button, GlassPanel, Card, Sheet, Skeleton, Tooltip, Pill …
  layout/                 Logo, Nav, Footer, PaintedHero, PageSkeleton, PageError
  styleguide/             demos for /styleguide only
  landing/                the landing page's sections and bento cards; StartButton (a call to action that a first visit takes through /welcome, D-103)
  welcome/                /welcome: WelcomeScreen (the client island: starts, keys, the Quran ID button and Skip), StartRow, WelcomeBackdrop, skeleton (D-101)
  reader/                 the surah reader: Reader (the client island), hero, rows, player, Aa, Reading mode, sheet, Moment, end block, the one-time CoachTip after /welcome
  quran/                  the Quran index: QuranIndex (the client island), toolbar, surah and juz tiles, chapter headings, skeleton
  today/                  Today: TodayHero (server; the painting and greeting picked by CSS from html[data-today-period]), TodayPage (the client island), the cards, MiniRoad, skeleton
  feelings/               Feelings: the grid (FeelingsGrid, FeelingTile), one feeling's session, hero, progress, card and actions, skeletons (D-046)
  duas/                   Duas: DuasSession (view, the open dua from the fragment, recitation, saved duas), the hero and its switch, the prophets' timeline, the by-need chips and sections, one dua's header, reading card and actions, skeleton (D-047)
  journey/                Journey: JourneyPage (the client island), the chrome that needs no geometry, in the first HTML (JourneyHeader, ChapterPanel, OverviewStrip, OrderSwitch), the sideways road (RoadSvg, RoadStops, Signpost, StopCard, RoadHint, JourneyBackdrop), the mobile road (MobileRoad, MobileChapterHead, ChapterChip), MeasureProbes, skeleton
  story/                  Story: StoryPage (the client island), the opener, steps, key ayah and ending screens, the Hijrah map (StoryMap, StoryMapSvg), the painted backdrop, top bar and footer, skeleton
  recite/                 Recite: ReciteClient and its hero, the microphone with its states (ListenerOrb, ListenerPanel), the recited ayahs and their bar (RecitedVerses, RecitationBar), the mushaf book (D-169, D-170)
  practise/               Practise: PractiseClient (the tabs, sessions and results), PractiseHome, PassagePanel with PassageChooser and StoryCard (Learn, Recite, Test), PractiseProgress, PractiseSession, LearnSession, EndPage (D-170)
  ambient/                the full-screen Ambient player: scene, verse, controls, Customise, sleep, Up next (D-153, D-167, D-168)
  ambient-page/           /ambient: where to start, the sets and all 114 surahs (D-168)
  explore/                Discover's rows at /explore, from content/explore.json (D-165, D-173)
  across/ questions/ they-ask/   the pages behind Discover (D-097, D-139, D-140, D-172)
  features/               /features: the category rail and the rows, from content/features.json (D-174)
  search/                 Search: SearchProvider (⌘K, /, focus restore, chapter prefetch) and SearchPalette (native top-layer dialog, combobox/listbox, QF word search)
lib/
  qf/                     Quran Foundation clients (server-only): config, env, token, http, errors, schemas (raw QF shapes), types (ours), content (getters), route-params (pure: route segments → integers), user (the User API: bookmarks, reading session, notes, goal, activity days, preferences), user-schemas (raw User API shapes); __fixtures__/ (redacted, D-025)
  content/                loads + validates content/*.json: schemas.ts, one loader per file, references.ts + gaps.ts (used by content:check)
  auth/                   Quran ID sign-in (server-only): PKCE and sealed cookies (crypto, login, session), token exchange and refresh (tokens, refresh), ID token and JWKS checks, the write rule and safe `next` (request), `withUser` for the user routes, input schemas and body cap
  onboarding/             the welcomed flag and who counts as welcomed (D-102), the landing's useWelcomeHref (D-103), /welcome's keys and Ramadan lead, the coach-tip hand-off, the start names loader (server-only, D-104)
  account/                the client's view of the account: AccountProvider (/me, the flash toast, expiry), SyncProvider, the offer-once rule and sync copy
  progress/               one interface, two stores: quranIdStore + localStore; keys.ts (the localStorage keys, no zod); sync.ts plans and applies the one-time bring-across; activity-outbox.ts holds reading until the account has it (D-163); note-limits (Quran ID's 6–10,000 characters)
  quran/                  pure helpers: verse keys, revelation order, juz/page maths, Latin/Arabic normaliser (normalise.ts); meta.json (QF chapter + juz metadata snapshot) + meta.ts; the index's loader (load-index.ts, server-only), the juz-name fetch it shares with Journey (load-juz-names.ts) and view logic (index-view.ts)
  search/                 pure query parser (query.ts), surah fuzzy matcher (match.ts), local + word result builders (results.ts), QF ayah filter (qf-results.ts), server chapter loader (load-chapters.ts) and static data helper (static-data.ts)
  season/                 the Hijri date, Ramadan night and the next 1 Ramadan from Intl's islamic-umalqura calendar (no dependency)
  routes/                 hidden-pages.ts: the pages served through hidden cached routes (quran, today, journey, story, feelings, duas, profile), shared by next.config, proxy and warm (D-037, D-041, D-042, D-055)
  story/                  Story: the server loader (load-story.ts) and data builder, the 5:3 clause match, the Hijrah map's stages, navigation (the URL's part and step, where Close goes), the pure ayah-clip controller and its hook
  recite/                 the shared listener and its download from our own domain (listener.ts, listener-files.ts, own-download.ts, resumable-fetch.ts), one recitation with pause (recitation.ts, microphone.ts), passages across surahs (passage.ts), a practice run and its result (use-practise-run.ts, practise-result.ts), Learn's steps (learn.ts), the on-device practice log, the mushaf's page maths (D-169, D-170)
  feelings/               Feelings: the server loader, the pure view builder, the step and swipe rules, the proxy's slug check (D-046)
  duas/                   Duas: the server loader, the pure view builder and "next dua" order, the fragment parser and navigation, the need scroll-spy, the saved-duas hook (D-047)
  journey/                Journey: the server loader (load-journey.ts) and data builder; pure maths for the road (layout-desk/-mobile, road-shape, strip, label widths, progress, groups, juz, scenes, card placement, view, physics, input) and the road model both roads draw from (road-model.ts); the client hooks (motion, gestures, controls, arrival, mobile road, stop card, order, stage size)
  today/                  Today's rules (period, season, preview, portion, journey, story of the day), the view builder, the pre-paint script, the Continue snippet hook and the server loader
  prepaint/               the one inline <head> script, joining the reader's and Today's pre-paint scripts
  async/                  mapLimit (bounded concurrency for QF calls)
  security/               response headers (CSP etc.) for next.config.ts; qf-hosts.ts (QF audio hosts: CSP + URL checks)
  text/                   html-to-text (QF HTML → plain paragraphs), entities (the one HTML entity decoder)
  ui/                     pure UI maths: star path, hero fade, progress, sheet gesture, toast queue, the end-of-surah road
  reader/                 the reader's server loader (load-surah.ts), its client hooks (verse pages, recitation, current verse, reading activity), which ayahs and seconds count as read (reading-activity.ts, D-163), keyboard map and pre-paint script
  audio/                  recitation timing lookup (verse and word under the playhead)
  goals/                  goal progress maths; qf-goal.ts, our goal as Quran ID's one range goal (D-056)
  profile/                Profile: the server loaders, the tab and hash rules, the Overview's maths (road window, stats, this week, chapters), journal and bookmark helpers, the lazy verse-text loader, and the framework-free goal picker and delete-data controllers
  goals/ heatmap/ …       pure logic, each with tests
content/                  everything editable (see docs/CONTENT.md)
public/images/            scenes, calligraphy, surah paintings (WebP)
styles/                   tokens.css (the design system), globals.css (reset, fonts, base)
design/reference/         the locked Claude Design boards (*.dc.html): the visual spec, not production code
scripts/                  content-check.ts, qf-smoke.ts, qf-meta-snapshot.ts, warm.ts (run by Node 26 directly, no build step)
tests/                    e2e/ (Playwright + axe smoke per page; mock-qf/ is the stand-in Quran ID for auth.spec.ts, D-045); unit tests sit beside their code
```

## Data flow

### Quran content (server)

1. `lib/qf/token.ts` gets a client-credentials token from QF OAuth (granular `content.*` and `search` scopes) and caches the settled token in memory until about 5 minutes before it expires. A pending token request is never shared between requests, because Workers can't settle a promise across requests (D-038).
2. `lib/qf/http.ts` (`qfGet`) adds `x-auth-token` and `x-client-id`, times out after 8 s, retries only 429, 5xx, timeouts and network errors (3 attempts, exponential backoff with jitter, `Retry-After` honoured) and refreshes the token once on a 401. Failures are typed `QfError`s (`kind`, `status`, `path`); nothing logs tokens or response bodies.
3. `lib/qf/content.ts` exposes typed getters: `getChapters()`, `getChapter(n)`, `getChapterInfo(n)`, `getVersesPage(n, { page, translationId })`, `getTranslationPage(n, { page, translationId })`, `getJuzs()`, `getTafsir(key, tafsirId)`, `getTranslations()`, `getChapterReciters()`, `getChapterAudio(reciterId, n)`, `search(q)`. Responses are parsed with zod (`schemas.ts`) into our own types (`types.ts`); the rest of the app never sees raw QF shapes. Resource ids come from `content/site.json` → `quran`.
4. Surah pages are not pre-rendered (D-034) and are cached in KV on first visit, revalidating every 6 days (D-023). Long surahs load in pages of 50 verses (QF's maximum): the first page is server-rendered, and the rest load as you scroll from `/api/verses/{surah}/{page}`, so Al-Baqarah never ships 286 verses of word data at once. That route is `force-dynamic` and cached in the browser only (a day), never in KV; a QF failure is an uncached 502 (D-039). The reader, the player and Today's Continue line retry a failed API request once, quietly (`lib/async/fetch-retry.ts`). Chapter audio comes from `/api/audio/{reciter}/{surah}`, which is never cached in KV (browser cache only, D-031). The reader sheet's Tafsir and QuranReflect posts load when a tab opens, from `/api/tafsir/{surah}/{ayah}` and `/api/reflect/{surah}/{ayah}/{lessons|reflections}`. Both are `force-dynamic`, cached in the browser only, never in KV (D-035). A translation other than the default (picked in Aa or Profile → Settings, `content/site.json` → `quran.translations`) loads in the browser from `/api/translation/{surah}/{page}?id=`, text only, keyed by verse: `force-dynamic`, browser-cached for a day, never in KV, and any id outside the list is a 404 with no QF call. The default translation keeps the path above unchanged (D-086).
5. Tafsir, chapter info and translation HTML is converted to plain paragraphs on the server (`lib/text/html-to-text.ts`: tags, comments and footnote markers stripped). We never render QF HTML. The one `dangerouslySetInnerHTML` is the pre-paint script in the root layout's `<head>` (`lib/prepaint/script.ts`: the reader's theme and sizes, Today's time of day, and the account card's last-seen shape), a constant string we wrote with no request data in it (D-032, D-037).
6. `/quran` is cached like a surah page through a hidden route (D-036): one QF `/chapters` call for names, the 30 juz-name verses (words referenced by `content/juz.json`), and everything else from meta.json and content. Read ticks, Continue and Ramadan are worked out in the browser.
7. `/journey` is cached the same way (D-041), with the same QF calls (`/chapters`, a `QfError` throws; the juz names through the shared `loadJuzNames`, failing soft) plus `content/journey/` and the surah stories. The server renders everything that needs no geometry (header, chapter panel, strip labels) and a CSS-sized road box; the browser measures the labels after `document.fonts.ready`, lays out the road (`lib/journey/layout-*`), reads progress, the order (`?order=mushaf`) and the season, and loads at most the painting in view and the next.
8. `lib/quran/meta.json` is a committed snapshot of QF chapter metadata (ayah counts, place, order, pages, juz, and each juz's surah ranges; no names, never Quran text), written by `pnpm qf:snapshot`. `content:check` bounds-checks every verse key against it and compares our revelation order with QF's.
9. `/story` is cached the same way through its own route group (D-042): one QF `/chapters`, one chapter-reciters list and one verse range per distinct key in `content/story/parts.json`; any `QfError` throws. The page never reads `searchParams`: the browser reads `?part=&step=` in a layout effect, writes it with `replaceState`, and loads at most the painting in view and the next. The ending's clause of 5:3 is picked from QF's words by `keyAyahWords` and `keyAyahSentence`, with a whole-verse fallback.
10. `/profile` is cached the same way (D-055), with three QF calls: `/chapters` (surah names for every tab), the chapter reciters and verse 1:1 (Settings' Arabic size sample); any `QfError` throws. Everything per reader is read in the browser from the store; Bookmarks' verse text comes from `/api/verses/{surah}/{page}` as each card nears the screen.

### Quran Foundation endpoints (checked against api-docs.quran.foundation and the live API, 8 Dec 2026)

| What                 | Request                                                                                                                               | Notes                                                                                                                                                                                                                                                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Token                | `POST https://oauth2.quran.foundation/oauth2/token`                                                                                   | `grant_type=client_credentials`, HTTP Basic client id/secret, form body, `scope=content.quran.read content.translations.read content.tafsirs.read content.audio.read content.reflections.read search` (the legacy `content` scope is refused). `expires_in` 3600, no refresh token                                                             |
| Every API call       | host `https://apis.quran.foundation`                                                                                                  | headers `x-auth-token: <token>`, `x-client-id: <id>` (not Bearer). Errors are `{ message, type, success: false }`; no rate-limit headers are documented                                                                                                                                                                                        |
| Chapters             | `GET /content/api/v4/chapters`, `/chapters/{n}`                                                                                       | `verses_count`, `revelation_place`, `revelation_order`, `bismillah_pre`, `pages: [first, last]`                                                                                                                                                                                                                                                |
| Chapter info         | `GET /content/api/v4/chapters/{n}/info?language=en`                                                                                   | HTML `text`; `chapter_info` can be null                                                                                                                                                                                                                                                                                                        |
| Verses               | `GET /content/api/v4/verses/by_chapter/{n}?words=true&word_fields=text_uthmani&fields=text_uthmani&translations=20&per_page=50&page=` | `per_page` max 50; `pagination.next_page` is null on the last page; words include an `end` marker (dropped) and a relative `audio_url`                                                                                                                                                                                                         |
| Translations         | `GET /content/api/v4/resources/translations?language=en`                                                                              | **20 = Saheeh International** (default). The reader also offers 85 Abdel Haleem, 19 Pickthall, 22 Yusuf Ali, 84 T. Usmani and 203 Hilali & Khan (D-086)                                                                                                                                                                                        |
| Tafsir               | `GET /content/api/v4/tafsirs/169/by_ayah/{key}`                                                                                       | **169 = Ibn Kathir (Abridged), English** (slug `en-tafisr-ibn-kathir`); one passage covers several ayahs (`verses` lists them)                                                                                                                                                                                                                 |
| Reciters             | `GET /content/api/v4/resources/chapter_reciters`                                                                                      | chapter-reciter ids (not `/resources/recitations` ids). **174 = Yasser ad-Dussary** (our default)                                                                                                                                                                                                                                              |
| Chapter audio        | `GET /content/api/v4/chapter_recitations/{reciterId}/{n}?segments=true`                                                               | `audio_url` on `download.quranicaudio.com`; `timestamps[].segments` = `[word, startMs, endMs]`. All 21 chapter reciters have word segments (checked on surah 1, 8 Dec). Some timings don't fit their file: Ad-Dussary's `qdc` files are trimmed by 3 s (D-033; `timingsMatchFile`)                                                             |
| Juz                  | `GET /content/api/v4/juzs`                                                                                                            | snapshotted into meta.json (D-036); `verse_mapping` per juz (QF repeats some entries; deduplicated)                                                                                                                                                                                                                                            |
| Search               | `GET /search/api/v1/search?mode=quick&query=&get_text=1&highlight=1&translation_ids=20`                                               | a separate API; `search` scope; matches arrive in `navigation` and `verses`, merged by key                                                                                                                                                                                                                                                     |
| Reflections          | `GET /quran-reflect/v1/posts/feed?filter[references][0][chapterId]=&…[from]=&…[to]=&filter[postTypeIds]=1`                            | `content.reflections.read` works with our client credentials (`postTypeIds` 1 reflections, 2 lessons); `languages=2` is English; we show only `reviewStatus` 1 (reviewed) or `verified` posts, and build links from the id (D-035); `posts/by-verse` needs a user token                                                                        |
| Authorize (user)     | `GET https://oauth2.quran.com/oauth2/auth`                                                                                            | the `.com` host, as discovery names it; `response_type=code`, PKCE `S256`, `state`, `nonce`, scopes `openid offline_access bookmark reading_session goal note activity_day preference`                                                                                                                                                         |
| Token (user)         | `POST https://oauth2.quran.foundation/oauth2/token`                                                                                   | `authorization_code` and `refresh_token` grants, HTTP Basic, form body. Refresh tokens rotate, and a reused one fails with `invalid_grant` (D-043)                                                                                                                                                                                             |
| Revoke               | `POST https://oauth2.quran.foundation/oauth2/revoke`                                                                                  | the refresh token, on sign-out; best effort, 3 s                                                                                                                                                                                                                                                                                               |
| JWKS                 | `GET https://oauth2.quran.foundation/.well-known/jwks.json`                                                                           | the ID token's RS256 key by `kid`, fetched per sign-in                                                                                                                                                                                                                                                                                         |
| User API             | base `https://apis.quran.foundation/auth/v1`                                                                                          | headers `x-auth-token: <user's access token>`, `x-client-id`. We call `/bookmarks`, `/bookmarks/bookmark`, `/reading-sessions`, `/notes` (and `/notes/by-verse/{key}`, `/notes/{id}`), `/goals/get-todays-plan` (per type, to find a goal's id), `/goals` (POST), `/goals/{id}` (PUT, DELETE), `/activity-days`, `/preferences` (D-044, D-056) |
| Word audio (browser) | `https://audio.qurancdn.com/{audio_url}`                                                                                              | public files, no token                                                                                                                                                                                                                                                                                                                         |
| Fonts (M3)           | `https://verses.quran.foundation/fonts/quran/hafs/uthmanic_hafs/UthmanicHafs1Ver18.woff2` (QF's `sura_names.woff2` was tried, D-030)  | bundled in `app/fonts/` (D-029) with credit "Quran fonts provided by Quran Foundation" while our developer account is active                                                                                                                                                                                                                   |

`/activity-days` is read for the heatmap (GET) and written to credit the reader's ayahs and time (POST, sent once and never retried, D-163).

`api.quran.com` and `api.qurancdn.com` were deprecated on 1 Dec 2026; never use them. Prelive (`apis-prelive`, `prelive-oauth2`) only serves surahs 1–2 and is not used.

### Our content (build)

`lib/content` imports `content/*.json`, validates it with zod, and exposes getters (`getSurahStory(68)`, `getImage('scene.hira-night')`, `copy('footer.backToTop')`). Surah and feeling files are loaded with templated dynamic imports, so each is its own small module. A schema failure fails `pnpm content:check` and the build, never at runtime. Client components never import `lib/content` (it would ship zod and the copy file): a server parent passes them the strings they need.

### User data

`lib/progress` defines one async `ProgressStore` interface: bookmarks, last reading session, notes, surahs read, juz read (D-057), the goal, reader prefs and seen moments. Components reach it through `useProgress()` from `ProgressProvider`, mounted in the `(app)` layout.

- **Shipped (M3), signed out:** `createLocalStore(storage)`. Versioned keys (`rv:v1:<name>`, listed in `PROGRESS_KEYS`), each parsed with a zod schema. Invalid or corrupt data falls back to the default and never throws. Prefs are clamped (Arabic 26–48 in steps of 2, translation 15–26) and stored as a plain JSON object so the pre-paint theme script can read them raw. If `localStorage` is missing or a write fails (quota, private mode), values live in memory for the session. Prefs and progress only, never tokens.
- **Server render:** the provider hands out an in-memory store until it mounts, then swaps in the `localStorage` one, so nothing touches `window` during SSR or hydration.
- **Deleting this device's data** (Profile's Settings, D-058) removes every `PROGRESS_KEYS` key and the welcomed flag (D-102), sync and account keys aside, and the provider swaps in a fresh local store (`forgetDevice`), so values held only in memory go too and every reader of the store reloads.
- **Shipped (M5), signed in:** `createQuranIdStore` implements the same interface through our `/api/user/*` routes, which call the QF User APIs with the user's token (D-044). Bookmarks, the reading session (Continue) and notes live in Quran ID; read surahs, juz read, seen moments, reader prefs and the goal stay in `localStorage` on both stores; signed in, the goal is also saved to Quran ID as one range goal, behind a confirm when Quran ID holds one this device didn't choose (D-056). Requests go one at a time, so a tab never races its own token refresh. `AccountProvider` (in the root layout) asks `/api/auth/me` once and swaps the store; a failed refresh swaps back to the local one and shows a toast. On first sign-in on a device, `SyncProvider` offers to bring local bookmarks, notes and Continue across, adding only, never editing or deleting what the account holds. The check reads the device first and asks Quran ID only when the device has something it hasn't already found the account to hold (D-044). Besides `PROGRESS_KEYS`, the account keeps three kinds of `localStorage` key, none of them a token or an identity: `rv:v1:sync:<account key>` (offered), `rv:v1:sync:<account key>:checked` (a fingerprint of the device's side), and `rv:v1:account:seen` (`in` or `out`, what `/api/auth/me` last said). The pre-paint script copies the last one onto `<html data-account>` so `/profile`'s skeleton takes the shape of the row it will show; nothing trusts it.

### Quran ID sign-in (OAuth 2.0 + OIDC, confidential client)

1. `/api/auth/login?next=` creates `state`, a `nonce` and a PKCE verifier, seals them with `next` into `rv_login` (10 minutes, `Path=/callback`), and redirects to QF's authorize URL.
2. `/callback` checks `state`, exchanges the code (with the client secret, server-side), checks the ID token in full (signature, `iss`, `aud`, `exp`, `nonce`), and stores the tokens and first name in `rv_session`: sealed (AES-GCM, key derived from `SESSION_SECRET`), `HttpOnly`, `Secure` on https, `SameSite=Lax`, 30 days. It clears `rv_login`, sets `rv_flash` (`signed-in` or `failed`) and redirects to `next`.
3. The browser asks `GET /api/auth/me` once per page load: who is signed in (first name, an opaque account key), refreshing the access token when under 5 minutes are left. `AccountProvider` then swaps in the Quran ID store, clears `rv_flash` and shows its toast.
4. `/api/user/*` unseals the cookie, refreshes when under 60 s are left, calls QF, and returns only the fields the UI needs. A refresh that QF refuses answers `401 refresh_failed` and leaves the cookie alone; QF being down keeps the session until its access token expires (D-043).
5. `POST /api/auth/logout` (JSON, same origin) revokes the refresh token at QF and clears the cookie.

Scopes requested: `openid offline_access bookmark reading_session goal note activity_day preference` (`offline_access` is what returns a refresh token; confirmed granted in the QF console, 10 Dec).

## Environments and config

| Name                               | Where                                                | Notes                                        |
| ---------------------------------- | ---------------------------------------------------- | -------------------------------------------- |
| `QF_CLIENT_ID`, `QF_CLIENT_SECRET` | `.dev.vars` locally, `wrangler secret` in production | server only                                  |
| `RESEND_API_KEY`                   | `.dev.vars` locally, `wrangler secret` in production | server only: adds newsletter signups (D-175) |
| `SESSION_SECRET`                   | same                                                 | 32 random bytes                              |
| `QF_ENV`                           | `wrangler.jsonc` vars                                | `production` (QF access granted 8 Dec)       |
| `APP_URL`                          | `wrangler.jsonc` vars                                | `https://quranrevelation.org`                |

QF endpoints: see "Quran Foundation endpoints" above. User APIs are at `https://apis.quran.foundation/auth/v1`. In the app, `lib/qf/env.ts` reads the credentials from `getCloudflareContext()` (`.dev.vars` under `pnpm dev`, secrets on Workers); scripts load `.dev.vars` themselves (D-024). `bindings.d.ts` types our secrets on `CloudflareEnv`.

Scripts: `pnpm qf:smoke` (live check of the client, prints counts only; `--record` refreshes the redacted fixtures), `pnpm qf:snapshot` (rewrites `lib/quran/meta.json`), `pnpm warm [origin]`.

Redirect URIs registered with QF: `http://localhost:3000/callback` and `https://quranrevelation.org/callback`.

## Deployment

- `pnpm listener:files [folder]` writes the on-device listener's files (100 MB) to `public/listener/`; run it once in the folder you deploy from. They are not in git, and `pnpm run deploy` stops if they are missing or wrong (D-169).
- `pnpm run deploy` = that check, then `opennextjs-cloudflare build && opennextjs-cloudflare deploy`, run by the owner from `main`, then `pnpm warm`. Before it, run `pnpm build`, `pnpm exec next start -p 3217` and `pnpm fonts:check http://localhost:3217`; after it, `pnpm fonts:check` against the live site. It fails if any Quran text isn't in the Hafs font (D-154); `pnpm dev` can't show this, because its CSS loads in a different order.
- The app is built with webpack (`next build --webpack`), not Turbopack, for the Worker bundle (D-039).
- Stale pages re-render through OpenNext's memory queue (`open-next.config.ts`, the `WORKER_SELF_REFERENCE` binding); `.github/workflows/warm.yml` visits every page daily (D-023).
- `quranrevelation.org` is a Workers Custom Domain on the Workers Paid plan (D-040): 30 s of CPU per request instead of the free plan's 10 ms, a 10 MiB Worker, and KV writes billed per million instead of capped at 1,000 a day.
- Images are pre-sized WebP with `images.unoptimized` (no image optimisation service).

## Performance budget

LCP under 2.5s on 4G for `/` and `/quran/1` (on `/` the first visit is the exception, by choice: Chrome ignores the full-screen still as a background, so the LCP is اقرأ when the opening reveals it, D-028) · JS per route under 150 KB gzipped (Motion loaded only where used) · hero paintings served as AVIF/WebP with explicit sizes · audio never preloaded until play.
