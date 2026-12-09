# Decisions log

One entry per decision, newest last. Never rewrite an old entry: supersede it. Format: **Decision · Why · Revisit when**.

### D-001 · 2026-12-07 · Context first, not another Quran wrapper

**Decision:** the product is the story behind each surah, with reading built on top. **Why:** no app tells the Quran's story in revelation order. **Revisit when:** never for this build.

### D-002 · 2026-12-07 · No hasanat, points, streaks or rankings

**Decision:** completion moments only. **Why:** Quran Foundation guidelines, and it isn't the spirit of reading. **Revisit when:** never.

### D-003 · 2026-12-07 · Quran text only from the Quran Foundation

**Decision:** Arabic, translation (Saheeh International), tafsir (Ibn Kathir) and audio come verbatim from the QF API by verse key; no AI tafsir. Our stories cite classical sources and are labelled Draft until reviewed. **Why:** trust; the track requires the Content API.

### D-004 · 2026-12-08 · Quran ID is optional

**Decision:** everything works signed out (`localStorage`); Quran ID syncs bookmarks, sessions, goals, notes and activity. **Why:** organisers value low friction, and they score meaningful User API use.

### D-005 · 2026-12-08 · Cloudflare Workers via OpenNext, not Vercel

**Decision:** Next.js on Workers with `@opennextjs/cloudflare`, the R2 incremental cache, and quranrevelation.org as a Workers Custom Domain. **Why:** the domain is on Cloudflare; scale and cost; no migration later. **Revisit when:** the bundle exceeds 10 MiB.

### D-006 · 2026-12-08 · No database of our own

**Decision:** our content is JSON in git; user data lives in Quran ID or `localStorage`. **Why:** nothing to host or secure; every content change is reviewed in git.

### D-007 · 2026-12-08 · The design is locked; the boards are the spec

**Decision:** `design/reference/*.dc.html` from Claude Design is ported 1:1; leftovers are fixed in code, not with new design rounds. **Why:** five days left.

### D-008 · 2026-12-08 · Everything editable lives in `content/`

**Decision:** stories, chapters, duas, feelings, copy and image choices are JSON validated by zod; components hold no copy, hex values or image paths. **Why:** the owner will keep changing stories and pictures; a change should touch one file and run one fast check.

### D-009 · 2026-12-08 · Tests check logic, not content

**Decision:** unit tests for pure logic; one Playwright + axe smoke test per page; no pixel snapshots; content is checked only by `content:check`. **Why:** content edits must never break tests; the time goes into the product.

### D-010 · 2026-12-08 · CSS Modules + tokens; micro-interactions built in-house

**Decision:** `styles/tokens.css` + one `.module.css` per component; our own small `components/ui`. The small details Astryx was meant for (button press and hover states, loading states, skeletons, toggles, tooltips) are built into these primitives with CSS and Motion, listed in `docs/DESIGN.md` §4.1. The Astryx docs (`astryx docs`, `astryx component`) may be read as a reference for interaction details, but the package is not installed. **Why:** same polish with no extra dependency, and nothing that can restyle the locked design. **Revisit when:** a detail can't be done well with CSS and Motion.

### D-011 · 2026-12-08 · Biome + Knip

**Decision:** Biome for lint and format (one fast tool), Knip for dead files, exports and dependencies. **Why:** fast local checks, and no dead code reaches `main`.

### D-012 · 2026-12-08 · CSP without nonces

**Decision:** a strict CSP except `script-src 'self' 'unsafe-inline'`. **Why:** nonces force dynamic rendering, which would turn off static caching of the surah pages. **Revisit when:** Next.js supports hashed inline scripts for static pages.

### D-013 · 2026-12-08 · Tafsir is rendered as text

**Decision:** QF tafsir HTML is stripped to plain paragraphs on the server. **Why:** no `dangerouslySetInnerHTML` and no sanitiser dependency.

### D-014 · 2026-12-08 · Checks run locally; CI is one light job

**Decision:** `pnpm check` before every push (a git hook); GitHub Actions runs one job (install, check, build) on PRs. Deploys run from the owner's machine. **Why:** fast feedback; Actions minutes are free for public repos but waiting on CI wastes time.

### D-015 · 2026-12-08 · Pre-render a few surahs; cache the rest on first visit

**Decision (changed by D-034: nothing is pre-rendered now):** pre-render only the surahs in `content/site.json` → `prerenderSurahs` (the demo path); the others render on demand and are cached in KV (forever at first; every 6 days since D-023); a `pnpm warm` script visits all 114 after each deploy. Long surahs load verses in pages of about 50. **Why:** building all 114 with word-by-word data makes builds slow, risks QF rate limits, and gives Al-Baqarah a huge first payload. **Revisit when:** QF publishes rate limits that allow a full build in under 2 minutes.

### D-016 · 2026-12-08 · Check the Worker size and Node version on day one

**Decision:** M0 deploys the empty skeleton first and records the compressed Worker size. If it is over 3 MiB, switch to Workers Paid ($5/month, 10 MiB) straight away rather than trimming features. Node 26 (Active LTS since Oct 2026, already used with wrangler and Playwright in the owner's other project); fall back to Node 24 LTS only if a tool fails on 26. **Why:** find hosting problems on day one, not on Saturday night. **Measured 8 Dec:** the skeleton Worker is 840 KiB gzipped, so the free plan is fine for now.

### D-017 · 2026-12-08 · Priority tiers decide what slips

**Decision:** Tier 1 (Landing, Quran index, reader, Journey, Today, Quran ID bookmarks + Continue) must be flawless before Tier 2 (Duas, Feelings, Search, Profile, Story); Tier 3 is extras. See `docs/ROADMAP.md`. **Why:** a reviewer flagged 12 routes in 5 days; a flawless core beats a rushed whole.

### D-018 · 2026-12-08 · Workers KV for the page cache, not R2

**Decision:** OpenNext's incremental cache uses Workers KV (binding `NEXT_INC_CACHE_KV`; the namespace `the-revelation-cache` was created with `wrangler kv namespace create` and its id is in `wrangler.jsonc`, since OpenNext fills the cache before the Worker exists). This supersedes the R2 part of D-005. **Why:** R2 isn't enabled on the account and turning it on needs a payment method; KV's free tier covers about 114 cached surah pages easily. **Revisit when:** the cache needs more than KV's free tier (1 GB, 1,000 writes a day).

### D-019 · 2026-12-08 · zod for content and API validation

**Decision:** add `zod` (exact version) for the content schemas in `lib/content/schemas.ts` and, from M2, for QF responses and route input. **Why:** one schema gives both the runtime check and the TypeScript type; `content:check` and the route handlers share it. **Revisit when:** never for this build.

### D-020 · 2026-12-08 · Motion only where CSS can't do it well

**Decision:** add `motion` (exact version) for two primitives only: the Sheet's drag-to-close with velocity and the SegmentedControl's sliding pill. Press, hover, the bookmark pop, skeletons, tooltips and toasts stay in CSS. Motion is imported only by those client components, so routes without them don't ship it. **Why:** a gesture with velocity and a shared layout animation are where hand-rolled code gets fiddly; everything else is cheaper in CSS. **Revisit when:** the reader player or the Journey light (M3/M4) needs it; each new use is a line here.

### D-021 · 2026-12-08 · Scripts run as TypeScript on Node 26, with no runner

**Decision:** `scripts/*.ts` run with plain `node` (Node 26 strips types natively); they and the `lib/` modules they import use relative imports with `.ts` extensions (`allowImportingTsExtensions`). **Why:** no `tsx` dependency and no build step for `content:check`. **Revisit when:** a script needs syntax that type stripping doesn't support (enums, parameter properties).

### D-022 · 2026-12-08 · Surah names in Aref Ruqaa; Reem Kufi dropped

**Decision:** self-host Aref Ruqaa (Arabic subset, not preloaded) for surah-name labels and the logo's اقرأ, as the boards do; Reem Kufi is never used by the boards, so it isn't shipped. **Why:** the locked design uses it on Tier 1 pages. **Revisit when:** M3 tries QF's ornamental surah-name font; keep whichever looks better.

### D-023 · 2026-12-08 · Pages revalidate every 6 days; a daily job visits them all

**Decision:** pages built from QF content (surah pages, and the landing page's sample verse) use `revalidate` of 6 days instead of caching forever (this changes D-015). Since D-034 no surah page is built at deploy: the first `pnpm warm` after a deploy renders all 114. OpenNext's memory queue re-renders a stale page through the `WORKER_SELF_REFERENCE` binding while the cached copy is served. A daily GitHub Actions job (`.github/workflows/warm.yml`, 03:17 UTC) runs `node scripts/warm.ts`, which visits `/` and all 114 surah pages, so every page is visited within a day of going stale and no cached copy gets near a week old, even if a run is late or skipped (a weekly run could let a copy reach 7 days plus the cron delay). **Why:** QF's developer terms let us keep cached API content for at most one week (fonts and mushaf images are exempt); QF itself sends `cache-control: max-age=604800`. `lib/quran/meta.json` keeps only structural facts (ayah counts, place, order, pages, juz), never names or text, for `content:check`. **Revisit when:** QF's terms change.

### D-024 · 2026-12-08 · `server-only` guards lib/qf; scripts run with the react-server condition

**Decision:** add `server-only` (exact version, SECURITY.md rule 1), so a client component importing `lib/qf` fails the build. Scripts that use `lib/qf` (`qf:smoke`, `qf:snapshot`) run with `node --conditions=react-server`, which resolves `server-only` to its empty module; Vitest aliases it to the same file. Scripts load `.dev.vars` with `process.loadEnvFile` and pass the credentials in with `setQfCredentials`; in the app they come from `getCloudflareContext()`. **Why:** the guard costs nothing and keeps the QF secret off the client; no extra runner is needed (D-021).

### D-025 · 2026-12-08 · QF tests use recorded fixtures with the Quran text redacted

**Decision:** `pnpm qf:smoke --record` saves trimmed live responses to `lib/qf/__fixtures__/`, replacing every text field (Arabic, translation, tafsir, search matches) with a placeholder or a fixed HTML sample. Unit tests replay them through a stubbed `fetch`; no test calls QF. **Why:** the tests check our parsing against QF's real shapes, while rule 2 (we never store Quran text) still holds. **Revisit when:** QF changes a response shape; re-record and re-run.

### D-026 · 2026-12-08 · The landing page: CSS and small hooks for motion, the board's colours made gold

**Decision:** the landing's opening, reveals, tickers and the pinned 23 years are CSS plus a few `requestAnimationFrame`/`IntersectionObserver` hooks (`lib/ui/motion.ts`, `lib/ui/opening.ts`); `motion` is not imported (D-020 unchanged). One pause control in the hero stops the video and every looping animation on the page (WCAG 2.2.2). Where the board breaks DESIGN.md §1, DESIGN.md wins: the "Two orders" tiles are navy (Makkah), sand (Madinah) and gold (Al-Alaq) instead of blue and green, the bento glow is navy instead of blue, and "Report an error" is gold ink instead of teal. Phones never play the hero video, as on the board. **Why:** the board's motion is mostly CSS already, and the owner chose the palette over the board (8 Dec). **Revisit when:** a landing effect needs springs or gestures.

### D-027 · 2026-12-08 · The landing page revalidates hourly and has no loading.tsx

**Decision:** `/` revalidates every hour instead of every 6 days (a refinement of D-023 for this page only). If QF is down during `next build`, the demo cards show their quiet fallback (no ayah) and the build logs a warning; the next hourly render heals it. After the build, a failed QF call throws in production, so the last good page stays cached. In `pnpm dev` the fallback is used too, so local work and e2e don't depend on QF. The route has no `loading.tsx`: the page is prerendered, and a Suspense skeleton streamed the whole page in hidden behind the skeleton. **Why:** QF's token endpoint returned 503 during a build on 8 Dec, which would otherwise have baked the fallback in for 6 days; hourly costs about eight QF calls an hour. **Revisit when:** the landing page stops showing QF content.

### D-028 · 2026-12-08 · The landing opening stays as designed, so first-visit LCP is the word

**Decision:** keep the opening's timing from the board: اقرأ appears at 2.9 s. Chrome leaves an image that fills the viewport out of LCP (it treats it as a background), so the still can't be the LCP element, and on a first visit the LCP is the word: about 4.4 s measured on the local Workers preview. Repeat visits in the tab and reduced motion start at rest (LCP 0.18 s). The still still loads first (preloaded, `fetchpriority=high`) and the videos only after hydration. Sizing the still a few pixels short of the viewport to get it counted was rejected as gaming the metric. **Why:** the opening is one of the design's signature moments (DESIGN.md §4); the owner chose it over a shorter opening on 8 Dec. **Revisit when:** Lighthouse or judging feedback weighs first-visit LCP over the opening.

### D-029 · 2026-12-08 · Quran Foundation's fonts are bundled, with `text_qpc_hafs` as the paired field

**Decision:** `UthmanicHafs1Ver18.woff2` lives in `app/fonts/` and loads through `next/font/local` (not preloaded). (QF's `sura_names.woff2` was bundled as a candidate too, then dropped by D-030.) Verse words use QF's `text_qpc_hafs`, the field this font is made for, and `Verse.text` is the kept words joined by a space, so display, copy and share use one script. The verse-end word (the verse number) is dropped from both: the reader draws its own ayah mark. The credit "Quran fonts provided by Quran Foundation" sits in the footer and the README. **Why:** QF allows bundling its fonts, with that credit, only as part of the app and while our developer account is active. **Revisit when:** our developer account lapses or QF changes the terms; then fall back to Noto Naskh.

### D-030 · 2026-12-08 · Surah names stay in Aref Ruqaa; QF's surah-name font is not shipped

**Decision:** surah names keep Aref Ruqaa: its 400 weight for names, loaded only inside the reader (`components/reader/surah-name-font.ts`), and 700 for the logo everywhere. A second Aref Ruqaa face on every page changed how axe measured the logo's اقرأ on the landing page, so the 400 face stays scoped to the reader. QF's `sura_names.woff2` (a ligature font: `068` draws Al-Qalam) was compared in the Al-Qalam reader hero at 1440 and dropped. **Why:** on the painted hero its thin, small strokes read worse than Aref Ruqaa's at the same size, and the locked boards were designed around Aref Ruqaa (this settles D-022's open question). **Revisit when:** a page needs surah names with full vowel marks, which only QF's font draws.

### D-031 · 2026-12-08 · Later verse pages go through a cached route handler that throws on failure; chapter audio stays out of KV

**Decision:** the reader loads verse pages 2…n from `GET /api/verses/{surah}/{page}` (path params, not a query string, so OpenNext keys each page as its own KV entry). It revalidates every 6 days like the surah pages (D-023: `revalidate = 518400`, `dynamicParams = true`, `generateStaticParams` returns none) and `pnpm warm` visits all 76 of them. Bad params are 404 (`notFound()`), checked against `lib/quran/meta.json`, never QF. A `QfError` is **thrown, never returned**: Next stores a route handler's returned status in its ISR entry (`node_modules/next/dist/build/templates/app-route.js:263–273`, `status: response.status`), so a returned 502 would be served for 6 days, while a thrown error skips the entry (`app-route.js:281–296` rethrows; `server/route-modules/app-route/module.js:259–265` only turns `notFound()`/redirects into responses). A first render then fails as an uncached 500; a failed revalidation keeps serving the last good copy and retries within 30 s (`server/response-cache/index.js:288–339`, `retainPreviousCacheEntry`). Chapter audio, `GET /api/audio/{reciter}/{surah}`, is `force-dynamic` and never in KV; it sends `Cache-Control: public, max-age=86400` for the browser only, checks the reciter against `getChapterReciters()`, and answers a `QfError` with an uncached 502 `{ "error": "upstream" }`. **Proven** on 8 Dec on a production server (`pnpm build && next start`, Node's fetch sent through a toggleable CONNECT proxy with `NODE_USE_ENV_PROXY=1`): QF down → `/api/verses/2/2` 500 and no cache file; QF back → the same URL 200 with 50 verses (`x-nextjs-cache: MISS`), then `HIT`; an entry aged past 6 days with QF down → 200 `STALE` with the old copy; QF back → `STALE`, then `HIT` with `revalidate` back to 518400. `route.test.ts` guards the throw. Not run under workerd (`pnpm preview`); the Next code paths cited are the ones OpenNext runs. **Why:** the free tier allows 1,000 KV writes a day. Cache entries are `/` + 114 surah pages + 76 extra verse pages (47 surahs have more than 50 ayahs) = 191, about 193 once `/quran` and `/today` land. OpenNext keys entries by build id, so each deploy rewrites about 193 entries when `pnpm warm` runs; in steady state each entry rewrites once per 6 days, about 32 writes a day from the daily warm job. Audio writes 0 (21 reciters × 114 surahs = 2,394 possible entries that bots could walk). One deploy plus warm a day is about 225 writes; at most 4 deploys a day stay under the cap (4 × 193 + 32 = 804), so we deploy once after all four M3 PRs merge. Two smaller costs: a 404 is cached too (OpenNext writes any status, `@opennextjs/aws/dist/adapters/cache.js:320–331`), so each distinct bad `/api/verses/…` URL costs one write; and during a QF outage a requested stale entry rewrites itself at most every 30 s. **Revisit when:** KV writes approach the cap (then reject bad `/api/verses` paths in `proxy.ts` before the cache), or we move to a paid plan.

### D-032 · 2026-12-08 · The reader's scope in M3, its pre-paint theme script and the nav that steps away

**Decision:** in M3 the reader ships with (owner, 8 Dec): "The story behind it" opening the side sheet with the surah's sourced `behind` paragraphs, shown only on surahs that have them (M4 keeps the sheet and adds a "Continue in Story mode →" link); the end block's goal card hidden until the reader has a goal; Saheeh International as the only translation (a fixed row in Aa); no translation footnotes; the player's repeat as Off / Verse (the board's "range" has no definition). A saved Night theme and text sizes are applied before paint by a constant inline script in the root layout (`next/script`, `beforeInteractive`, only on `/quran/<n>`), which writes to `<html>` (`suppressHydrationWarning` there); the reader keeps it in sync and removes it on unmount. _(Updated 9 Dec, D-037: `next/script beforeInteractive` turned out to run only once Next's chunks load, which can be after the first paint, so a saved Night theme could still flash Ivory on a full load. The script is now part of one plain inline `<script>` in the root layout's `<head>`, run while the page is parsed; `tests/e2e/reader.spec.ts` checks the theme is Night on the first frame.)_ While the reader is scrolled down, the site nav and the phone tab bar step away (`:root[data-reader-away]`), as on the board. **Why:** the owner chose these over the board where M3 has no page to link to yet; a script rendered inside a component is never run on client navigation and React warns about it; a theme applied after hydration would flash Ivory. **Revisit when:** Story mode (M4), Profile goals (M5) or a translation picker (Tier 3) land.

### D-033 · 2026-12-09 · QF timings that don't fit their audio file are flagged; made-up reader URLs stop at the proxy

**Decision:** `getChapterAudio` sets `timingsMatchFile: false` when the last verse's `toMs` runs more than 1,500 ms past the file's `duration` (QF rounds durations to whole seconds, so up to ~1 s is rounding). `pnpm qf:smoke` reports every mismatch for surahs 1, 2 and 68 across all chapter reciters. The check on 9 Dec found four: Yasser ad-Dussary 2 (+4,380 ms) and 68 (+3,690 ms), AbdulBaset AbdulSamad [Mujawwad] 2 (+3,040 ms) and Abdullah Ali Jabir 68 (+15,490 ms). For Ad-Dussary, both QF routes that return files (`/chapter_recitations/174/{n}` and its list form) serve the trimmed `download.quranicaudio.com/qdc/...` copy, whose first 3.0 s are cut, while the timings were made for the untrimmed `/quran/` copy (the owner's cross-correlation: a constant 3,000 ms shift). QF's docs list no route that returns the untrimmed file with timings. The owner decided (9 Dec): a flagged recitation plays with **no word or verse highlight and no auto-scroll** (the player still works); the default reciter becomes **Mishary al-Afasy (7)**, whose timings fit 113 of 114 surahs (checked 9 Dec across all 114: the one mismatch is Ibrahim, 14, +9,650 ms, which plays unhighlighted; every other surah is within −40 to +1,500 ms, with word timings on all 114); and **Abdullah Ali Jabir (158) is hidden** through `content/site.json` → `quran.hiddenReciters`, because QF serves Saad al-Ghamdi's timings for him (identical to the millisecond on surahs 1, 2 and 68), which the one-sided rule can't catch. Separately, `proxy.ts` sends any surah, verse-page or audio URL that can't exist (`lib/quran/reader-paths.ts`) to the 404 page before rendering, with `Cache-Control: no-store`, so made-up URLs never become KV entries (closes the open point in D-031). **Why:** timings from another cut of the recording make every highlight lag or lead the voice; and each distinct cached 404 was a KV write against the free tier's 1,000 a day. **Revisit when:** QF serves matching files or timings for these reciters (re-run `pnpm qf:smoke`).

### D-034 · 2026-12-09 · No build-time pre-rendering; `pnpm warm` fills the cache after each deploy

**Decision:** `/quran/[surah]` returns no `generateStaticParams` (like `/api/verses`, D-031), and `content/site.json` no longer has `prerenderSurahs`. Every surah renders on its first request and is cached for 6 days (D-023); `pnpm warm` makes that first request for all 114 right after a deploy, and the daily job keeps them warm. **Why:** CI builds without QF keys (they live only in Cloudflare and `.dev.vars`), so pre-rendering `/quran/1` failed the build; and a build that calls QF depends on QF being up at deploy time (D-027). **Revisit when:** CI gets its own read-only QF credentials and a pre-built demo path matters more than build independence.

### D-035 · 2026-12-09 · The reader sheet: Ibn Kathir as text, reviewed QuranReflect posts only, both routes outside KV

**Decision:** the sheet's verse view has three tabs. **Tafsir** is Ibn Kathir (Abridged, QF id 169) only; QF's HTML becomes plain paragraphs on the server (`htmlToParagraphs`, D-013), and lines that are mostly Arabic are set `lang="ar" dir="rtl"`. A picker for other tafsirs is a Tier 3 roadmap item. **Lessons** and **Reflections** come from `GET /quran-reflect/v1/posts/feed`, filtered to one ayah and `languages=2` (English). QF separates them by **`postTypeId`**: 1 = Reflection, 2 = Lesson. We request one type with `filter[postTypeIds]` and also drop any returned post of the other type. A post is shown only if QF marks it reviewed (**`reviewStatus === 1`**; QF's docs give 1 reviewed, 2 pending review, 100 legacy) or verified (post **`verified === true`**). Drafts and reported posts are dropped, and we show at most 5. `body` is plain text (QF sends mentions, tags and formatting beside it, never inline). It is still rendered only as React text, cut to an excerpt of 600 characters and 6 paragraphs. The author is the public `fullName` (then first + last name, then username); avatars are never shown. Each link is built by us from the numeric post id on the fixed origin `https://quranreflect.com` (`/posts/{id}`, and `/{surah}/{ayah}?feed=true` for "More on QuranReflect"). No URL from the API is passed through, and links open in a new tab with `rel="noopener noreferrer"`. Both routes, `/api/tafsir/{surah}/{ayah}` and `/api/reflect/{surah}/{ayah}/{lessons|reflections}`, are `force-dynamic` like chapter audio (D-031). They send browser-only `Cache-Control` (a day for tafsir, an hour for posts) and answer a `QfError` with an uncached 502, which the sheet shows as a quiet "Try again". A tafsir 404 from QF becomes an empty 200 ("no commentary"). `proxy.ts` 404s ayahs that don't exist. **Why:** 6,236 ayahs × 3 tabs in KV would spend the free tier's 1,000 daily writes many times over, so the KV budget in D-031 is unchanged. The review filter keeps unreviewed community writing out of a Quran reader, and building URLs ourselves means a changed or hostile API field can't send readers elsewhere. Nearly every English post is reviewed today (checked on 68:4, 2:255 and 1:1–7, 9 Dec), so the filter rarely hides anything yet. **Revisit when:** QF documents `moderationStatus` (2 on almost every post, 3 on one, meaning unknown), or the posts feed gains a reviewed-only filter.

### D-036 · 2026-12-09 · /quran renders on first request through a hidden route; juz names are fetched words

**Decision:** `/quran` is served by a `next.config.ts` rewrite (afterFiles) to a hidden dynamic route, `app/(app)/quran-index/[view]/page.tsx`, reached at `/quran-index/all`. It has `generateStaticParams` returning `[]`, `dynamicParams = true` and `revalidate = 518400`, like `/quran/[surah]` (D-034), so it renders on its first request (`pnpm warm` makes that request right after `/`) and is cached as **one** KV entry for 6 days (D-023). There is no `app/(app)/quran/page.tsx`. The hidden route is not a second public URL: `proxy.ts` answers any direct request to `/quran-index` or below with the 404 page and `Cache-Control: no-store` (`isHiddenIndexPath` in `lib/quran/reader-paths.ts`), and the rewrite can't be caught by that rule because the proxy runs before next.config rewrites (`node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/proxy.md`, "Execution order"), so it sees `/quran`. `tests/e2e/quran-index-route.spec.ts` checks both sides. The path strings live once in `lib/quran/index-route.ts`; the proxy matcher repeats the root as a literal because Next reads the config statically. The page makes one QF call for the surah names (`/chapters`); ayah counts, place, revelation order and each juz's surah ranges come from `lib/quran/meta.json` (the snapshot now holds the ranges, numbers only). Read ticks, Continue and Ramadan are worked out in the browser after hydration, so the cached page holds nothing per user or per day.

**Juz names and rule 2:** the board shows each juz's traditional Arabic name (الم, سيقول, عم…). Those are Quran words, so we never type them: `content/juz.json` holds, per juz, the verse key and word position (and word count, for names like تلك الرسل) the name comes from, plus a transliteration for screen readers. The page fetches those 30 verses' `text_qpc_hafs` words from QF when it renders (4 at a time; 1 token + 1 chapters + 30 verses stays under the Workers free plan's 50 subrequests) and sets them in QF's Hafs font (D-029). QF's hizb sign (۞), which it puts inside the first word of a hizb's first verse, is stripped. Each of those 30 calls gets one attempt and all of them share an 8 s budget, so a slow QF costs names, never a long first render. A failed word leaves that card as "Juz n" without the name, and the page never fails for it (the owner's call): the trade-off is that a page rendered while QF was failing keeps that gap until the next render, up to 6 days (the daily warm doesn't force one). `content:check` checks every key against meta.json; meta.json has no word counts, so `pnpm qf:smoke` checks the word spans live.

**KV budget (D-031):** unchanged. D-031's "about 193" already counted `/quran` and `/today` (191 + 2), so one deploy plus warm stays about 193 writes and the 4-deploys-a-day ceiling (4 × 193 + 32 = 804) holds. The juz-name calls happen once per render, not per visitor, so they add QF calls but no KV writes, and the hidden path is never cached as its own 404 because the proxy answers first.

**Rejected:** the landing's build fallback (D-027): CI builds without QF keys, so the index would be baked in with no names for 6 days, and the index is nothing without them. `force-dynamic`: it would render all 114 cards and 31 QF calls on every request against the Workers free plan's 10 ms CPU limit.

Also: the surah-name font (Aref Ruqaa 400, D-030) moved to `components/ui/surah-name-font.ts`, since the index needs it as well as the reader; it is still loaded only on those two pages. **Revisit when:** CI gets QF credentials (D-034), or Next lets a root page opt out of build-time rendering without a rewrite.

### D-037 · 2026-12-09 · /today is cached like /quran through one hidden-route rule; its time of day is set before paint

**Decision:** `/quran` and `/today` share one rule. `lib/routes/hidden-pages.ts` holds the hidden root (`/cached`), the one accepted param (`all`) and the table of pages (`quran` → `/quran`, `today` → `/today`). `next.config.ts` builds a rewrite per page from it, `scripts/warm.ts` visits every public path in it, and `proxy.ts` answers anything at or under `/cached` with the 404 page and `Cache-Control: no-store` (`isHiddenPath`, which replaces D-036's `isHiddenIndexPath`; the matcher repeats `/cached/:path*` as a literal because Next reads it statically). The index moved from `app/(app)/quran-index/[view]` to `app/(app)/cached/quran/[view]`; Today lives at `app/(app)/cached/today/[view]`. Each keeps its own dynamic segment with `generateStaticParams → []`, `dynamicParams = true` and `revalidate = 518400`, which is what defers the render to the first request (D-034) and keeps it as one KV entry for 6 days (D-023). Today makes one QF call when it renders (`/chapters`, for surah names); everything else is our content and `meta.json`. A `QfError` is left to throw, so a failed first render is an uncached error page (D-031).

**Nothing per user or per day is in Today's HTML.** The page never reads `searchParams`, so `/today` and `/today?preview=…` are the same entry. The time of day, the season, the story of the day, today's reading, Continue and the journal are worked out in the browser by pure functions in `lib/today/` (period, season, preview, portion, journey, story-of-day, view), from a `Date` and `lib/progress`. The rules come from the board's logic: periods from 03:00 (dawn), 06:00 (day), 16:00 (evening) and 19:30 (night); greetings switch at 03:00, 12:00, 16:00 and 19:30; the season is Ramadan, then Friday, then a countdown within 62 days of 1 Ramadan (`nextRamadan` in `lib/season/hijri.ts`, Intl `islamic-umalqura`, no dependency), else none; the juz goal splits a juz over seven days with Saturday as day 1 and Friday as day 7. The choices they pick from (periods and their paintings, greetings, the season's surahs, the story-of-the-day order, the date locale, the feeling chips) live in `content/today.json`, checked by `content:check`.

**The hero shows no wrong time of day.** A second `next/script beforeInteractive` script in `app/layout.tsx` (`lib/today/prepaint-script.ts`, only on `/today`) sets `data-today-period` and `data-today-greeting` on `<html>` from the same thresholds and `?preview=` tokens; a unit test runs it against `todayClock` for every minute of the day. In the App Router an inline `beforeInteractive` script is not run where it sits: it is queued in `self.__next_s` and run by `appBootstrap` once Next's client chunks load (`node_modules/next/dist/client/script.js:282–290`, `app-bootstrap.js:61–62`), which can be after the first paint. So the hero names no painting and shows no greeting until the attribute is set: before that it is its plain base colour, with the first greeting holding the line's space unseen, and nothing is downloaded. On client navigation `TodayPage` sets the same attributes in a `useLayoutEffect` (before paint), re-checks every minute, and clears them on unmount, like the reader. The cross-fade is switched on (`data-today-ready`) only after that first set, so arriving never fades, and a period change while the page is open does. Each period's painting is a CSS custom property, chosen by `html[data-today-period]` rules as a `background-image`, so the browser downloads only the painting that shows (only its 9:16 version on phones); `tests/e2e/today.spec.ts` records the hero on every frame of a full load and of a client navigation. All greetings are in the `<h1>`; CSS shows the one the attribute names (at most six, the CSS has a rule each). The reader's D-032 script runs the same way, so its "no Ivory flash" has the same window on a full load; that is not changed here.

**The Continue snippet** is Quran translation text, so it is never stored: the browser reads it from the existing `/api/verses/{surah}/{page}` for the page that holds the ayah. Pages 2… are already warmed (D-031). Page 1 of a surah is server-rendered into `/quran/{n}` and was never fetched through the route, so a session in ayahs 1–50 creates `/api/verses/{n}/1` entries on demand (the owner's call): at most 114, each written only when someone continues that surah, and once per 6 days after that. **KV budget:** `/today` itself is the "+ 2" D-031 already counted with `/quran`, so warm stays about 193 writes per deploy. In the worst case every page 1 is also visited, 193 + 114 = 307 per deploy, and 3 deploys a day stay under the free plan's 1,000 (3 × 307 + 32 = 953); the planned single deploy after M3 is far below either.

**Left out, with ROADMAP leftovers:** "Change goal" (no goal UI until M5/M6); "Remind me before Ramadan" (the board's control is a switch that stays on; a one-time `.ics` download doesn't fit a switch without changing the board, and remembering "on" needs a second store method); Ramadan's "Mark as read" (no per-juz record; until one exists a juz counts as done when every surah it touches is read). "Sync to QuranReflect with Quran ID" is hidden while `site.signIn` is false. With no goal, the reading card reads as the board's default, "A surah a day" (the owner's call). `ProgressStore` gains one method, `getLatestNote()`.

**Rejected:** a cookie or edge logic to vary the HTML by hour (one KV entry per variant, and per-user data in a shared cache); four stacked `<img>`s cross-faded by opacity, as the board draws it (eight downloads with the 9:16 versions); a default painting before the attribute is set (it would be fetched and shown first on every full load); reading `searchParams` on the server for previews (one KV entry per preview URL). **Revisit when:** Quran ID sync or a goal picker lands (Change goal, Mark as read), or KV writes approach the cap.

**Update · 2026-12-09 (fix/prepaint):** the full-load gap above is closed. Both pre-paint scripts (the reader's, D-032, and Today's) are now one plain inline `<script>` in the root layout's `<head>` (`lib/prepaint/script.ts` joins them, each still its own `try` block checking its own path). The browser runs it while it parses the HTML, before the first paint, so on a full load of `/today` the hero shows the right painting and greeting from the first frame, and a saved Night theme is Night from the first frame of `/quran/<n>`. The CSP already allows `'unsafe-inline'` scripts, so it needs no hash or nonce, and the HTML stays the same for everyone, so caching is unchanged. React logs no warning about it, checked in the dev console and by the e2e console check on full loads and on client navigation (the root layout is a Server Component, so the client only hydrates the tag and never creates it). Its `dangerouslySetInnerHTML` takes only that constant string, never request data. The "base colour until the attribute is set" rule stays, now only for visitors without JavaScript. `tests/e2e/today.spec.ts` and `tests/e2e/reader.spec.ts` record every frame and fail on the old `next/script` layout. **Rejected:** keeping `next/script` (`beforeInteractive` is queued until app bootstrap in the App Router).

### D-038 · 2026-12-09 · The QF token is never shared as a pending promise; the KV budget counts fetch entries

**Decision:** `lib/qf/token.ts` keeps only a settled token in module memory (until about 5 minutes before it expires) and never a pending request. Until a token is cached, each caller asks QF itself. This replaces the in-flight sharing from M2. **Why:** the first production warm after M3 (9 Dec, deploy `c60b28a`) left isolates where every QF-backed render failed with Workers' "This promise was created by a request that has since ended, so it can never settle" (`wrangler tail`). A token request started by one request was awaited by others; when the first request ended before it settled, the shared promise could never settle in any later request, and its own deadline timer, created in the ended request, never fired either. `/quran/40` and `/quran/51` answered 500 or 200 depending on the isolate. The same run left 15 `/api/verses/{n}/{p}` entries cached as an empty **405** with `s-maxage=31536000`. Next answers 405 only when it finds no handler for the method (`server/route-modules/app-route/helpers/auto-implement-methods.js`), so they are most likely the same failure reaching the route module's lazy load; this is not proven. A new deploy gets a new build id, so those entries are never read again. If a 405 entry appears after this change, look into it on its own. A cold isolate now costs a few token requests during a burst, and none after that. `token.test.ts` checks that concurrent callers never share a request and that one caller's stuck request never blocks the next.

**KV budget, corrected (D-031):** OpenNext also stores Next's data cache in KV: each distinct QF `GET` made during an ISR render is a `.fetch` entry. The `c60b28a` warm wrote 196 page entries and 56 fetch entries, so one deploy plus warm is about **252** writes, not 193. With the on-demand `/api/verses/{n}/1` entries (D-037, at most 114), the worst case is about 366 a deploy. Two deploys a day stay under the free plan's 1,000 (2 × 366 + 32 = 764); a third is safe only when few page-1 entries were requested. **Revisit when:** KV writes approach the cap, or Next or OpenNext lets the QF fetches skip the data cache without making the pages dynamic.

### D-039 · 2026-12-09 · Verse pages leave KV; the build uses webpack; one quiet client retry

**Decision:** three changes, made together after the second M3 deploy (`2fbf8db`).

1. `/api/verses/{surah}/{page}` is `force-dynamic` like `/api/tafsir` (D-035): it is never in KV, sends `Cache-Control: public, max-age=86400` for the browser only, and answers a `QfError` with an uncached `502`. This supersedes D-031's cached verse route and D-037's on-demand page-1 entries. `pnpm warm` now visits only `/`, `/quran`, `/today` and the 114 surah pages (117 requests).
2. The build is `next build --webpack` (`package.json`), not Turbopack, the Next 16 default.
3. The reader's verse pages, the recitation player and Today's Continue line fetch through `fetchWithRetry` (`lib/async/fetch-retry.ts`). It makes one retry after 400 ms on a network failure or any error status except 404, and never retries after an abort. A failure after that shows the existing quiet error (Try again, the player's error state, or no Continue line).

**Why:** after D-038, the warm on production still left 27 of the 76 later verse pages cached as an empty **405** with `s-maxage=31536000`. About 1 in 3 fresh renders of that route failed this way. Next answers 405 only when it finds no handler for the method (`auto-implement-methods.js`). At the same time, `/api/audio`, which was never cached, failed about 1 time in 4 with `TypeError: (0 , r.m) is not a function` (`wrangler tail`). Both look like a route module whose exports are missing when it is first used in some Worker isolates. Our code has no import cycles, and neither failure showed up in `pnpm preview` (three cold-start bursts across eight routes), so we read it as a Turbopack-bundle-on-OpenNext problem in production, not proven. Webpack is OpenNext's longer-tested path. Caching the verse route in KV turned any such failure into a broken page for the life of the build. Uncached, a failure costs one retry. This also takes up to 190 writes a deploy (76 warmed pages plus up to 114 page-1 entries) out of the budget.

**KV budget (supersedes D-038's numbers):** about 117 page entries plus their QF `.fetch` entries per deploy plus warm, roughly 170, so the free plan's 1,000 writes allow several deploys a day.

**Cost:** each visitor's scroll past ayah 50 (and each Continue line) is one QF call, cached in their browser for a day.

**Revisit when:** the 405 or `is not a function` errors appear under webpack (then they are not Turbopack's, and need a reduced repro for OpenNext), or QF rate limits verse pages.

**Update · 2026-12-09 (feat/journey):** `pnpm warm` also visits `/journey`, the third hidden-route page (D-041): `/`, `/quran`, `/today`, `/journey` and the 114 surah pages, 118 requests.

**Update · 2026-12-09 (feat/story):** `pnpm warm` also visits `/story`, the fourth hidden-route page (D-042): `/`, `/quran`, `/today`, `/journey`, `/story` and the 114 surah pages, 119 requests.

### D-040 · 2026-12-09 · Workers Paid, for the CPU limit

**Decision:** the account is on Cloudflare **Workers Paid** ($5 a month, the owner's call), not the free plan. The Worker keeps the default CPU limit of 30 s per request. No code or config change goes with it.

**Why:** the free plan stops a request after 10 ms of CPU. `wrangler tail` showed fresh surah renders at 36 to 67 ms and verse pages at a median of 30 ms (max 230 ms). Right after each M3 deploy, fresh renders failed with 503s. Afterwards some isolates failed every request, cached pages included, with Workers' "This promise was created by a request that has since ended" error in 3 ms of CPU. Our reading: a request stopped for CPU leaves module-level work half-done (a shared promise, a half-loaded route module), and later requests in that isolate inherit it. That is also the most likely common trigger behind D-038's stuck token and D-039's 405s and `is not a function` errors. D-038 and D-039 stay: they remove the ways a stopped request could poison an isolate or the cache. This was not proven by a controlled repro, since the free-plan failures never showed in `pnpm preview`, which has no CPU limit. After the upgrade, a run of 364 uncached API requests on production (all 190 verse pages, 114 recitations, 60 tafsirs) returned 364 × 200. The sampled logs had no errors, and 25 of 26 sampled requests used more than 10 ms of CPU.

**KV budget:** the paid plan bills KV writes per million instead of capping them at 1,000 a day. D-031, D-038 and D-039's deploys-per-day ceilings no longer bind, though each deploy plus warm still writes about 170 entries.

**Revisit when:** the bill matters more than the CPU headroom, or OpenNext's cold renders get cheap enough for 10 ms.

### D-041 · 2026-12-09 · /journey: a cached hidden route, a road laid out in the browser, and what was left off the board

**Decision:** `/journey` is the third page in the hidden-route table (D-037): `HIDDEN_PAGES` gains `journey`, so `next.config.ts` rewrites `/journey` to `app/(app)/cached/journey/[view]` (`generateStaticParams → []`, `dynamicParams = true`, `revalidate = 518400`), `proxy.ts` answers `/cached/journey/…` with the 404 page and `Cache-Control: no-store`, and `pnpm warm` visits `/journey`. `loadJourney` (`lib/journey/load-journey.ts`) makes the same calls as `/quran`: `/chapters` for the surah names, whose `QfError` is left to throw (a failed first render is an uncached error page, D-031), and the 30 juz names through the shared `loadJuzNames` (`lib/quran/load-juz-names.ts`, failing soft per juz, D-036). That is 32 QF subrequests per render (1 token, 1 chapters, 30 verses), fine on Workers Paid (D-040), and their `.fetch` entries join the KV budget alongside the page entry (D-038). Everything else is our content (`content/journey/chapters.json`, `stretches.json`, the surah stories) and `meta.json`. Checked in `pnpm preview`: `/journey` answers `MISS` then `HIT`, and `/cached/journey/all` is a 404 with `no-store`.

**Nothing per user, per day or per order is in the HTML.** The page never reads `searchParams`, so `/journey`, `/journey?order=mushaf` and `/journey?preview=ramadan` are one entry. Progress (read ticks, the current stop, "x of y read", the bars), the road's geometry, the order and the season are worked out in the browser:

- **Server-rendered chrome, a CSS-sized road box.** The chapter header (calligraphy, kicker, title, line, the progress bar's shell), the chapter panel and the overview strip's labels need no geometry, so they render on the server. Per-user numbers render as same-width hidden placeholders until progress resolves, so nothing flashes wrong and then right. Only the road and its stops wait for measurement, inside a box CSS sizes at 768 px with a skeleton road bar in it (desktop: the stage under the nav; mobile: `--journey-road-box-h-mobile`, which the server estimates from the road's stop and chapter counts with `estimatedRoadBox`). The road appearing causes no layout shift (e2e, also for a reader deep in the road). **One consequence of reading the order on the client:** on a phone, `/journey?order=mushaf` shifts the footer once, because the server sizes the box for 114 stops in 9 chapters and the client then lays out 30 juz in 6 stretches.
- **Measured, then re-laid out, anchored.** Labels are measured with canvas `measureText` in the fonts they render in (`MeasureProbes`), after `document.fonts.ready` and again when more fonts arrive, and the road is laid out again on resize (a `ResizeObserver` on the stage, one frame of debounce), across 768 px included. A re-layout keeps the reader's place: the stop at the focus line keeps its x on desktop, the stop nearest the middle of the screen keeps its y on mobile. The mobile arrival scroll is skipped if the reader has already scrolled or the URL has a hash.
- **Paintings load lazily.** At most the painting of the chapter in view and the next one are requested, judged where a glide ends, not along the way; a full load requests at most two (e2e, with motion on and off, on both roads). Paintings mount on the client, and WebKit fetches an `<img>`'s `src` the moment it is set, so `JourneyBackdrop` sets `src` in the ref callback, after the `<img>` is inside its `<picture>`; otherwise WebKit downloads both sources.
- **`?order=mushaf`** is read in a layout effect and written with `history.replaceState`, like `/quran`'s order. "Tonight" on the juz road comes from Today's season rule (`?preview=ramadan` previews it, D-037).

**The drawn grain.** The board's road grain (`JR_GRAIN`) is a file that isn't in `Assets/`. Its stand-in is drawn, not shipped: `--journey-road-grain` in `styles/tokens.css` is an inline SVG data URI, a 128 px `feTurbulence` fractal-noise tile stitched to tile and coloured to dark sand flecks by a `feColorMatrix`. `RoadSvg` reads the token from CSS and fills the road with it as a pattern at the board's opacity (0.85). ROADMAP keeps a leftover to swap in the original if it is recovered from Claude Design.

**Off the board, on purpose:**

- **Year marks along the road** (the board's 611…632 ticks) are left out: we have no sourced year per surah, and ticks placed by interpolation would print dates we can't stand behind. The overview strip still maps the road onto 610–632 by placing each stop linearly inside its chapter's `start`/`end` (a scroll position, not a claim), and each signpost shows its chapter's first year from `years`, as the board does.
- **Year ranges:** only Al-Anfal's changed (the owner's answer). Chapter 7 is "622–624" with `end` 624.9; chapter 8 is "624–630" with `start` 624.9. Labels and boundaries only: no surah moves chapter, since membership follows the revelation order in content.
- ~~**"Watch the story"** in the chapter header is left out until `/story` exists (PR 2 adds it, to the chapter's `storyPart`).~~ Shipped with `/story` (see the update below). "Continue: {surah} →" stays.
- **"Mark as read" on a juz** stays hidden, as on Today (D-037): a juz counts as read when every surah it touches is read. No new `ProgressStore` method.
- **Patterns** (the lens chip, row and popover) are not built (Tier 3).
- **Stops follow the board** (the owner's answer): a click, Enter or Space pins a stop's card (again closes it), hover only previews and never moves focus, Escape closes it and returns focus to the stop. "Its story" shows only when the surah has a story behind it (`behind.length > 0`) and links to `/quran/{n}#story`; the label's book icon uses the same check.
- **The juz road's stretch subtitles** ("Al-Fatihah to An-Nisa") are hand-typed on the board and follow no single rule, so `stretches.json` names each stretch's `fromSurah`/`toSurah` (checked by `content:check`) and QF gives the names, in QF's spelling ("Al-'Ankabut").

**Rejected:** a server-rendered road (the layout needs measured label widths, and progress decides where the road opens, so it would render twice and shift); per-order or per-preview cache entries (`searchParams` on the server, one KV entry per URL); loading every painting up front (six large downloads for one or two on screen); interpolated year marks (unsourced dates); shipping a guessed grain bitmap. **Revisit when:** `/story` exists (Watch the story), per-surah years are sourced (year marks), progress records a juz on its own (Mark as read), or the original grain file turns up.

**Update · 2026-12-09 (feat/story):** "Watch the story" shipped (D-042). Each chapter head on the revelation road, desktop and phone, has a link to `/story?part={storyPart}`, server-rendered, with a 44 px target. `storyPart` is now carried through `buildJourneyData` and the road model. The other Journey leftovers (mobile DOM and focus order, crowding on short desktops) are still open in the ROADMAP.

### D-042 · 2026-12-09 · /story: its own route group, a clause of 5:3 for the ending, and what was left off the board

**Decision:** `/story` is the fourth page in the hidden-route table (D-037): `HIDDEN_PAGES` gains `story`, so `next.config.ts` rewrites `/story` to `app/(story)/cached/story/[view]` (`generateStaticParams → []`, `dynamicParams = true`, `revalidate = 518400`), `proxy.ts` answers `/cached/story/…` with the 404 page and `Cache-Control: no-store`, and `pnpm warm` visits `/story` (D-039's update line has the new count, 119). The route lives in its own group, `app/(story)/`, because Story is full screen: no nav, tab bar or footer. It has the same providers as `(app)` and its own `layout`, `loading.tsx` and `error.tsx`. The page never reads `searchParams`, so `/story` and `/story?part=4&step=2` are one cache entry; `?part=&step=` is read on the client in a layout effect and written with `history.replaceState`. `loadStory` makes one QF `getChapters()`, one `getChapterReciters()` and one `getVerseRange` per distinct verse key in `content/story/parts.json` (6 today). Any `QfError` throws, so a failed first render is an uncached error page (D-031).

**Content.** `content/story/stage.json` holds each part's painting framing (`pos`, `stepPos`, `stepScale`, `mobilePos`) and the year on the timeline (`mark`), checked by `content:check`. It has no `side`: the step panel is always at the bottom left, as on the board. The owner approved edits to part 6 of `parts.json` only: `keyAyahContext` and `keyAyahSource` (the line about 5:3), `keyAyahWords` {40, 50} and `keyAyahSentence` {3 of 5}.

**The ending is a clause of 5:3, not the whole verse** (the owner's call). The Arabic is QF's words 40 to 50 of the verse, the English is sentence 3 of 5 of QF's Saheeh International text with the footnote markup stripped, shown as an excerpt with ellipses from copy. The reference is "Al-Ma'idah 5:3", and the clause carries no ayah-end mark. It never throws at runtime: if the match fails, the ending shows the whole verse, smaller, with the clause in gold. The match is checked by a unit test on a recorded QF 5:3 fixture (`lib/story/__fixtures__/`), so a change in QF's words fails the build instead of the page. Recitation plays only the clause, by word timings; with no timings it plays the whole verse.

**The masked أكملت.** The navy أكملت on the ending is the existing gold artwork, `calligraphy.part-6`, used as a CSS mask over `--story-ink` (the navy token; the reader's night bismillah does the same, M3). No new image. It is `role="img"` with its `aria-label` from `images.json`, and forced-colors mode gets a fallback.

**Recitation streams** (the owner's check). Al-Baqarah's file is 116 MB. It loads by two 206 range requests, and under 1 MB had arrived when 2:183 started. WebKit (Playwright) plays and seeks correctly. A real iPhone check is still the owner's.

**Rulings during the build:**

- **R1:** the clip (play from a word to a word) is a pure controller, tested in Node. No jsdom, since that is a new dependency.
- **R3:** `touch-action: pan-y pinch-zoom` on the stage: swipes move through the story, and zoom stays available.
- **R4:** the phone timeline's dots are 24 × 44 px targets. Six 44-wide dots don't fit beside Back and Next; 24 px meets WCAG 2.5.8.
- **R6:** the map sits beside its panel only when the panel gets at least 360 px; otherwise, as on portrait tablets and phones, the card stacks above the panel.
- **R7:** Close and Escape go back after an in-app arrival (a soft navigation, or a same-origin referrer), and otherwise open `/journey`.
- **R8:** the play button's name is constant, and its state is `aria-pressed`.
- **R9:** the source line's opacity is 0.8, not the board's 0.6, so it reaches 4.5:1 over bright paintings.

**Journey's "Watch the story"** is on each chapter head of the revelation road, desktop and phone, linking to `/story?part={storyPart}` (the D-041 update).

**Off the board, on purpose:**

- **Per-step source links.** The board derived sunnah.com links from each step's source text. Content has one `link` per part, so steps show their source line without a link. That is a content gap, listed in the PR and the ROADMAP.
- **The "Two orders, one Quran" explainer**, **Patterns**, and the reader sheet's "Continue in Story mode →" (D-032) are not built.
- **Parked minor:** with classic scrollbars the stacked tablet map's card overshoots the stage by about 7 px.

**Rejected:** a server-rendered position from `searchParams` (one KV entry per URL, D-038); jsdom for the clip (a new dependency, R1); a new navy image for أكملت (the mask does it); showing the whole of 5:3 (the owner wanted the clause); throwing when the clause doesn't match (a bad QF change would take the ending down). **Revisit when:** steps get their own source links, the reader sheet gets "Continue in Story mode →", or a real iPhone shows the recitation can't stream.

### D-043 · 2026-12-10 · Quran ID sign-in: a confidential client, sealed cookies, and a refresh rule that never signs a reader out by accident

**Decision:** Quran ID sign-in (M5 PR 1) is the authorization code flow with PKCE (S256), run by our server as a confidential client. The scopes are `openid offline_access bookmark reading_session goal note activity_day preference`. `offline_access` is what returns a refresh token (granted, confirmed in the QF console on 10 Dec). `profile` is not in discovery's `scopes_supported`, and the first name comes from the ID token. The endpoints come from QF's discovery document: authorize at `https://oauth2.quran.com/oauth2/auth` (discovery names the `.com` host for this one), and token, revoke and JWKS at `https://oauth2.quran.foundation`. The issuer is accepted with or without a trailing slash.

**The ID token is checked in full with Web Crypto, with no dependency** (`lib/auth/id-token.ts`): RS256 only, a `crit` header refused, the signature against the JWKS key its `kid` names (fetched per sign-in, 8 s timeout), then `iss`, `aud` = our client id, `exp` and `nbf` (60 s skew) and `nonce`. Only `sub` and the first name (capped at 64 characters) are kept. The token itself is dropped.

**Three cookies**, all `Secure` when the request is https:

- `rv_login`: `{ state, nonce, verifier, next }`, sealed, 10 minutes, `Path=/callback`, `HttpOnly; SameSite=Lax`. `/callback` clears it, and QF's codes are single-use. With no `rv_login` (a reload or Back), `/callback` lands on `/today` with no flash.
- `rv_session`: `{ v: 1, sub, firstName, at, atExp, rt, rtExp, scope }`, sealed, `Path=/`, `HttpOnly; SameSite=Lax`, `Max-Age` = the refresh token's lifetime (30 days from issue, our figure: QF doesn't state one). About 2 KB sealed; a test pins it under 3,800 bytes.
- `rv_flash`: `signed-in` or `failed`, 60 s, `Path=/`, **not** httpOnly on purpose. `AccountProvider` reads it, shows the toast and clears it. It holds no data. Putting the result in the URL would make every landing page a separate cached entry.

Sealing is AES-GCM-256 with a key derived by HKDF-SHA-256 from `SESSION_SECRET`, with a different `info` per cookie, so one can't be replayed as the other. The format is `v1.<iv>.<ciphertext>`. A tampered, foreign, expired or undecodable cookie reads as no session and never throws. A missing `SESSION_SECRET` makes `/api/auth/login` answer 503.

**The refresh rule (D-038).** QF rotates refresh tokens: reusing one fails with `invalid_grant`. So:

- `/api/auth/me` refreshes when under 5 minutes of access token are left, and `/api/user/*` when under 60 s are, so `/me` does most of the work. Nothing pending is shared between requests.
- Every answer after a refresh carries the new cookie, errors included, because the old refresh token is dead by then.
- In the browser, `quranIdStore` sends one request at a time, so a tab never races itself. `/me` retries once, and the store retries a `refresh_failed` once after 500 ms. A second failure calls `POST /api/auth/logout`, swaps to the local store and shows "You've been signed out of Quran ID…".
- A refused refresh (`invalid_grant`, or a 401 from QF on the call itself) answers `401 { error: 'refresh_failed' }` **without clearing the cookie**, since another tab may already hold the newer one.
- **A QF blip is not a sign-out.** If QF is down (a timeout, a 5xx, an unparsable answer), the current access token keeps being used until it expires, then the answer is a 502 `upstream`, which the store treats as a failed call and not a sign-out.

**Sign-out** is a `fetch` of `POST /api/auth/logout` (a form redirect off-site would be blocked by CSP `form-action 'self'`). The server revokes the refresh token at QF (best effort, 3 s) and clears the cookie either way. It doesn't sign the reader out of Quran ID itself, as QF documents.

**`next`** (where to land) must be a same-site path. `^/(?![/\\])` is checked on the raw value and again on the result of resolving it as a URL, because parsing drops tabs and newlines and collapses dot segments (`/\t/evil.com` and `/.//evil.com` both pass the raw pattern and become `//evil.com`). It is capped at 512 characters and defaults to `/today`. `/callback` redirects to origin + path, never to a resolved URL.

**Rejected:** a public client with PKCE only (QF has a secret and we keep it server-side); an auth library (a dependency for 200 lines of fixed checks, and it would sit on the Workers CPU budget); `localStorage` for tokens (XSS-readable, D-012); a shared in-flight refresh promise (Workers can't settle a promise across requests, D-038); clearing the cookie on a failed refresh (it would sign out a tab whose sibling just rotated the token); the flash in the URL. **Revisit when:** QF documents a refresh-token lifetime, or `offline_access` stops being granted (then drop it: sessions last one hour and `/me` shows signed-out with the toast).

### D-044 · 2026-12-10 · The User API proxies, the Quran ID store, and what stays on the device

**Decision:** the browser never calls QF's User API. It calls `/api/user/*`, which `withUser` (`lib/auth/with-user.ts`) wraps: the write rule, the session, the refresh rule (D-043), then a handler that calls `lib/qf/user.ts` (`https://apis.quran.foundation/auth/v1`, headers `x-auth-token` and `x-client-id`). Every answer is `private, no-store` and `force-dynamic`. Routes:

- `bookmarks`: GET, POST `{ key }`, DELETE `?key=`. Each answers the whole list of keys, and adding a bookmark QF already holds counts as done.
- `reading-session`: GET, POST `{ surah, ayah }`.
- `notes`: GET `?key=` or `?latest=1`, POST (append a new note), PUT (save the verse's note), DELETE `?key=`. `notes/all` (GET) feeds the sync check.
- `goal` (today's plan, in the reader's `x-timezone`), `activity-days` (`?from&to`, up to 366 days) and `preferences`: read-only. They are built, parsed and tested, and no UI uses them yet (the Profile PR does).

**The contract.**

- **Writes:** `POST`, `PUT` and `DELETE` (and `/api/auth/logout`) need `Origin` equal to the request's own origin and `content-type: application/json`, else `403` with no QF call (`isAllowedWrite`).
- **Size:** a body over 48 KB is a 413, counted as it streams, since `Content-Length` can be absent or false. The plan said 12 KB; 10,000 characters of emoji or Arabic is 20 to 40 KB. A bad body or query is a 400.
- **Keys:** `68:4` and `2:255-257`, inside the surah, in one canonical spelling (`068:004` and `68:4-4` become `68:4`). Bookmarks take a single ayah.
- **Retries:** QF calls retry rate limits and server errors, but a `POST` is retried only on a 429, because any other failure may have created the row (a duplicate note).
- **Answers:** QF failures are 502 `upstream`, or 401 `refresh_failed` for a revoked token. Errors are logged by kind, status and path only.

**The store (`createQuranIdStore`).**

- **Bookmark writes are intents:** `setBookmark(key, bookmarked)` POSTs to add or DELETEs to remove, as the reader asked, never a toggle worked out from a list that may be stale (another tab, quran.com). Both are safe to repeat. A bookmark tapped on the device's store while `/api/auth/me` is still answering is sent again to the Quran ID store when it takes over, so it doesn't flip back (`intentsToReplay`, device to account only; a sign-out never copies the account's taps onto the device).
- **Bookmarks** are type `ayah` with `mushafId` 2 (`QF_MUSHAF_ID`, QCFV1). It is the mushaf quran.com web uses by default: its default font `MadaniV1` maps to `Mushaf.QCFV1 = 2` in `quran/quran.com-frontend-next` (read 10 Dec). Bookmarks are per mushaf, so this must match for them to show on quran.com.
- **The reading session** is `reading-sessions`: GET the latest, POST `{ chapterNumber, verseNumber }`. Only the newest place still waiting in the store's queue is sent, so a reader moving quickly costs one POST, not one per verse.
- **Notes:** our "one note per verse" is the newest QF note whose range is exactly that verse (`2:255-2:255` is `2:255`). Save edits it or creates one; delete removes every exact-verse note. A range note `2:255-2:257` reads as `2:255-257`. QF entity-encodes bodies, so they are decoded once (`lib/text/entities.ts`, shared with the HTML-to-text helper). QF needs 6 to 10,000 characters: `lib/progress/note-limits.ts` holds both numbers for the editor (it asks for 6 and stops at 10,000), both stores, the sync plan and the server's own check, and counts characters (code points) after trimming, as the server does. The editor saves nothing until the verse's saved note has loaded: a skeleton until then, and on a failed load an error with Try again, so it can't write over a note it never showed.
- **Stay in `localStorage` on both stores:** read surahs, seen moments, reader prefs and the goal. QF has no read-surah or moment model, the pre-paint script reads prefs raw, QF's reciter ids are recitation ids and not our chapter-reciter ids, and QF's goals (pages, time, range) don't match ours.

**The sync** (`lib/progress/sync.ts`) only ever adds:

- bookmarks are the union;
- the session goes across only if it is newer and at a different verse (a fast device clock would otherwise keep offering a place the account has);
- notes are appended with POST beside whatever the verse has, unless the account holds the same text there; a note Quran ID would refuse (under 6 or over 10,000 characters) stays on the device, or it would be offered forever;
- nothing remote is edited or deleted.

It is offered once per account per device (`rv:v1:sync:<account key>`, the key a hash of `sub`, so the browser never holds the `sub`). The sheet shows its result inside itself. Until synced, `/profile` keeps a "Bring this device's progress across" row.

**The check stays off Quran ID on ordinary page loads** (`checkSync`). It reads this device's side first. With no bookmark, no session and no note within the limits there is nothing to bring, and Quran ID isn't asked at all; that is most signed-in readers. A plan that comes back empty never opens the sheet, so the account is never marked offered and would otherwise be checked on every load: instead a fingerprint of the device's side (a hash of its bookmarks, session and notes, order-free) is kept under `rv:v1:sync:<account key>:checked`, and later loads skip the account's three reads while the device's side still matches. Signed in, the pages write to the account, not the device, so the fingerprint changes only when something is added here while signed out; then the account is checked again. A check that finds something to bring forgets the fingerprint. Once the sheet has been offered, only the profile's row asks for a check, and the row always reads the account (it ignores the fingerprint), so it never shows a stale "nothing to bring". A failed check offers nothing and is tried again on the next load.

**`/profile` is interim:** a static page with the account row (the ID line, Sign in or Sign out, the sync row) and the QF credit that QF requires in settings. The Profile PR replaces the page around it.

**Rejected:** calling QF from the browser (secrets, CORS and the cookie rule); a second local copy of the account's bookmarks (it drifts); overwriting on sync (the owner's rule: add, never replace); retrying a POST on 5xx; mapping our goal onto QF's. **Revisit when:** the live check shows a bookmark in QF's Favorites collection doesn't delete or quran.com uses another mushaf, QF counts note length in another unit than we do, or the Profile PR wants the read-only routes.

### D-045 · 2026-12-10 · e2e: a mock Quran Foundation, and a serial `auth` project

**Decision:** `tests/e2e/mock-qf/server.ts` is a small Node server (port 4010, bound to 127.0.0.1) standing in for Quran ID in Playwright. It answers authorize (approves at once, with `code` and `state`), token (code and refresh, with a switch that makes refresh fail), JWKS (a key made at start), revoke and the User API endpoints, all in memory. `/__control` lets a test reset it, change token lifetimes, make refresh fail or delay bookmark reads, and read what it stored. It never touches the real QF or a real account.

**Pointing the app at it.** `authEndpoints()` reads `QF_AUTH_ORIGIN` and `QF_USER_API_ORIGIN` only when `NODE_ENV !== 'production'`, so a deploy can never be redirected (a unit test checks it). `playwright.config.ts` starts the mock and passes these to `pnpm dev`.

**A serial `auth` project** runs `auth.spec.ts` alone, once, at both viewports: the mock holds one signed-in reader, so the desktop and mobile projects would race on it. The other projects ignore that spec, so the rest of e2e stays parallel. Every test resets the mock first and sets `expiresIn` or failing refresh before it signs in.

**Stop your own `pnpm dev` first.** Playwright reuses a server already on port 3000, which would have no mock origins. `auth.spec.ts` therefore asserts the login redirect goes to `localhost:4010` and fails with "stop your own pnpm dev and rerun" if it doesn't.

**Rejected:** testing against real Quran ID (a real account's password, rate limits, and no way to force an expired token); a mock inside the app (test code in production); `msw` (a new dependency, and it can't stand in for the authorize redirect). **Revisit when:** QF offers a sandbox or test client, or the project moves e2e to CI.
