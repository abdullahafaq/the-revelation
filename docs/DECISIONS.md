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

**Decision:** in M3 the reader ships with (owner, 8 Dec): "The story behind it" opening the side sheet with the surah's sourced `behind` paragraphs, shown only on surahs that have them (M4 keeps the sheet and adds a "Continue in Story mode →" link); the end block's goal card hidden until the reader has a goal; Saheeh International as the only translation (a fixed row in Aa); no translation footnotes; the player's repeat as Off / Verse (the board's "range" has no definition). A saved Night theme and text sizes are applied before paint by a constant inline script in the root layout (`next/script`, `beforeInteractive`, only on `/quran/<n>`), which writes to `<html>` (`suppressHydrationWarning` there); the reader keeps it in sync and removes it on unmount. While the reader is scrolled down, the site nav and the phone tab bar step away (`:root[data-reader-away]`), as on the board. **Why:** the owner chose these over the board where M3 has no page to link to yet; a script rendered inside a component is never run on client navigation and React warns about it; a theme applied after hydration would flash Ivory. **Revisit when:** Story mode (M4), Profile goals (M5) or a translation picker (Tier 3) land.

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
