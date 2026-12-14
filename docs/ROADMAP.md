# Roadmap and progress

The single source of truth for what's next and what's done. Tick an item in the same PR that finishes it. Each milestone ends with a GitHub release. Times are the owner's (UTC+8); the deadline is **Mon 14 Dec, 12:59 PM** (Sun 13 Dec, 11:59 PM EST).

Legend: `[ ]` to do · `[~]` in progress · `[x]` done · ✂ cut first if late

## Priority tiers (what slips first)

- **Tier 1, the demo path (must be flawless):** Landing → Quran index → Surah reader → Journey → Today, plus Quran ID sign-in with bookmarks and Continue synced.
- **Tier 2 (polished, simpler; they reuse Tier 1 parts):** Duas, Feelings, Search, Profile (without the heatmap first), Story.
- **Tier 3 (only once Tiers 1 and 2 are polished):** the Profile heatmap, onboarding beyond one screen, Patterns, mushaf order on Journey, Wrapped.

Never start a Tier 2 page while a Tier 1 page has a known bug.

## M0 · Live skeleton → `v0.1.0` (Tue 8, tonight)

- [x] Docs, agent rules, repo conventions
- [x] Export the Claude Design prototype into `design/reference/` (15 boards + 72 states, 8 Dec)
- [x] Scaffold Next.js + OpenNext, Biome, Knip, Vitest, Playwright, the `pnpm check` hook (Next 16.4.6; Worker 840 KiB gzipped, under the free 3 MiB)
- [x] Create the public GitHub repo, protect `main`, enable secret scanning + push protection (v0.1.0 released 8 Dec)
- [x] `wrangler login`, secrets set, deploy the skeleton to quranrevelation.org (live 8 Dec; KV cache namespace created)
- [x] Add `https://quranrevelation.org/callback` in the QF app

## M1 · Foundations → part of `v0.1.0` (Wed 9)

- [x] `styles/tokens.css` + fonts from the boards (Fraunces, Inter, Noto Naskh Arabic, Aref Ruqaa; Reem Kufi unused)
- [x] `components/ui` primitives (Button, Card, GlassPanel, Sheet, Skeleton, Tooltip …) and a noindex `/styleguide`
- [x] Content layer: schemas, loaders, `pnpm content:check` (+ `--complete`, `--report`), `images.json`, `copy/en.json`, drafts imported from the boards
- [x] Images copied into `public/images/` (WebP, sized)
- [x] Nav, the gradient footer, PaintedHero, loading/error/not-found states, security headers

## M2 · Quran Foundation client + landing → `v0.1.1` (Wed 9)

- [x] Token cache, typed content getters, zod parsing, error handling (`pnpm qf:smoke` live check)
- [x] QF metadata snapshot (114 chapters, ayah counts) for `content:check`; every verse key in range, revelation order matches QF
- [x] Landing page (`/`)

## M3 · Read → `v0.2.0` (Thu 10)

- [x] Surah reader: intro, bismillah, verse rows, word hover + audio, player, Aa, Reading mode, end block
- [x] Tafsir / Lessons / Reflections sheet (Ibn Kathir; reviewed QuranReflect posts only, D-035)
- [x] Quran index (revelation / mushaf / juz; Ramadan's Tonight, D-036)
- [x] Today (time-of-day hero, today's reading, Continue, Journey card, season card, story of the day, journal, feelings, D-037)
- [x] **Content:** the 114 one-line surah stories drafted

## M4 · The story → `v0.3.0` (Fri 11)

- [x] Journey (desktop sideways road, mobile vertical, chapter panel, switch; D-041)
- [x] Story mode (6 parts; D-042)
- [ ] ✂ Patterns
- [x] ✂ mushaf order on Journey (the juz road and Ramadan's 30 nights, `?order=mushaf`)

## M5 · Your Quran → `v0.4.0` (Sat 12)

- [x] Feelings (the grid, one feeling a card at a time with recitation, "Write about this ayah" → `#note-N`; D-046)
- [x] Duas (the prophets' timeline and By need, one dua at `/duas#<id>` with recitation, Save as a bookmark, feelings' dua links; D-047)
- [x] Quran ID sign-in + `lib/progress` (PR 1, D-043 to D-045): sign in and out, the nav initials, bookmarks, Continue and notes in Quran ID, the one-time bring-across sheet, an interim `/profile` account row; goal, activity-days and preferences are read-only routes with no UI yet (Profile PR)
- [x] Profile (PR 4, D-055 to D-058): Overview, Journal, Bookmarks and Settings with the tab in the hash; the reading goal, saved to Quran ID as a range goal when signed in; juz marked read; deleting this device's data (the heatmap calendar followed, D-059)
- [x] Search (PR 5, D-065): ⌘K / Ctrl+K / `/` palette on live QF names and QF Search API, plus `/search` no-JS fallback page

## M6 · Ship → `v1.0.0` (Sun 13)

- [x] V3 paintings (22 scene pairs), Round 11 brand mark/icons/manifest/share images, Round 12 SVG calligraphy masks & star avatar, and polish pass (D-070 to D-074)
- [x] Explore hub (`/explore`, 5-tab phone nav, D-096) and They Ask You… (`/they-ask`, `#tafsir-N` deep link, D-097)
- [x] Onboarding (✂ down to one screen): `/welcome`, three starts, the reader's one-time tip (D-101 to D-104)
- [x] Recite (`/recite` and `/recite/mushaf`, D-110 to D-115): on-device Find a verse with its story, Practise (hifz) with hidden words and gentle slip marking, and 604-page Madani mushaf book that turns pages as you recite
- [x] Recite, second pass (D-169 to D-171): one listener for the visit, pause and continue, a download that resumes; `/recite` in the site's painted-hero look; `/recite/practise` in five tabs (Home, Learn, Recite, Test, Progress); the mushaf alone on a phone's screen
- [x] Recite: the listener's files come from our own domain, with tilawa.dev behind them (D-169)
- [x] v1 features (D-129 to D-150): report by email, `notranslate` on Quran text, cross-tab single audio player, playing tab title, mushaf wake lock, per-surah resume, keyboard shortcuts `?` dialog, calm motion polish, Explore desktop dropdown, "Coming soon on iPhone" landing section, Across the 23 years (`/across`), Questions Allah asks you (`/questions`), Compare translations, inline footnotes, on-device slip history & mushaf margin dots, ayah-range Looper, 308 short links, 114 per-surah OG images, Share verse as image, Revise today, Somewhere new, and Revealed around the same time
- [x] Discover (`/explore`, was Explore): three labelled rows and a matching nav menu from one list (D-165)
- [x] Ambient mode page at `/ambient`, with Up next and autoplay in the player (D-168)
- [x] Discover's pages: actions in reach, tighter tops (D-172, D-173)
- [x] All features page at `/features` (D-174)
- [x] Release notes: `v1.0.0` (11 Dec), `v1.1.0` and `v1.2.0` (14 Dec)
- [ ] Ambient: the owner reviews the set titles, picks and paintings in `content/ambient.json` (`status: draft`)
- [ ] Ambient: try autoplay to the next surah, the lock screen and full screen on a real iPhone and Android phone
- [ ] ✂ Wrapped
- [ ] Full pass: axe, keyboard, mobile 390, reduced motion, Lighthouse
- [x] The demo video (≤ 4 min), also on the landing page (D-176)
- [x] Submitted Mon 14 Dec (owner's time), Quran track

## Build leftovers from the design rounds

- [x] Journey: the hairline at the road's left start; year ranges in `journey/chapters.json` (Al-Anfal 624)
- [x] Reader: the goal ring is full when "Today's surah ✓"; "months left" counts from the goal's creation; the real Uthmani Hafs font + word timings
- [x] Profile: heatmap from QF `activity_day` (D-059; reminders are hidden, D-055)
- [x] Reading here counts on Quran.com: signed-in ayahs and time go to QF `activity_day` (D-163)
- [x] Main: the command palette still offers "Turn on Kids mode"; don't port it (Kids mode was removed)
- [x] Reader (M3): try QF's ornamental surah-name font for surah names and keep whichever looks better than Aref Ruqaa (Aref Ruqaa kept, D-030)
- [x] Assets the boards use but `Assets/` doesn't have: Story's navy أكملت (the ending screen); drawn as a CSS mask over `--story-ink` from the existing gold artwork, no new file (D-042; the reader's night bismillah does the same, M3)
- [ ] Journey: swap the drawn road grain (`--journey-road-grain`, D-041) for the original file if it's recovered from Claude Design
- [ ] Journey (Tier 2, PR 2 or later): on mobile the DOM and focus order is the chip, then all nine chapter heads' Continue links, then the road; interleave each chapter's head with its stops
- [ ] Journey: below about 640 px of desktop height (1280 × 600) the up-next card tucks under the nav and the road's labels crowd the chapter header; pick a minimum stage height or a shorter header
- [ ] Story: per-step source links; the board derived sunnah.com links from each step's source text, but content has one `link` per part, so the steps show their source line without a link (a content gap, listed in the PR)
- [ ] Reader: "Continue in Story mode →" in the surah sheet (D-032)
- [ ] Story: the "Two orders, one Quran" explainer is not built
- [ ] Story: on a stacked tablet map (768 px, classic scrollbars) the map card overshoots the stage by about 7 px; parked as a minor
- [x] Landing (M2): copy `Assets/video/hero-intro` + `hero-loop` (removed in D-071; hero is now `scene.hero-dawn` still)
- [x] Landing: the Sign in links are hidden until Quran ID sign-in lands; set `"signIn": true` in `content/site.json` in M5 (on; signed in, the nav link is the initials badge)
- [x] Footer links need pages: "How we source stories" (`/sources`) and "Privacy and Terms" (`/privacy`) (D-078)
- [x] Nav: the search button links to `/search` for now; it opens the ⌘K palette once Search lands (M5)
- [x] PaintedHero: light paintings (`page-quran`, `page-profile`, `madinah-golden`, `arafat-morning`, etc.) get strengthened top scrims so hero text passes AA contrast (D-070)
- [ ] Feelings: the Comfort board's breathing horizon glow and scroll parallax on the hero (D-046); a static glow could be a `PaintedHero` option
- [ ] Button `sm` is 40 px tall across the app (the boards' `rv-sm`), under the 44 px target rule; fix once in `components/ui/Button`
- [x] Reader: recitations whose timings don't fit QF's file play unhighlighted; default reciter al-Afasy (7); Ali Jabir (158) hidden (D-033)
- [x] Reader: a translation picker (QF English translations), Tier 3: six offered in Aa and Profile → Settings, surah reader only (D-086)
- [ ] Reader: Tajweed colours, deferred: QF's tajweed text breaks in our QPC Hafs font; likely route is a tajweed colour font (D-087)
- [ ] Reader: a tafsir picker in the sheet (the board offers Ibn Kathir, Ma'arif al-Qur'an and Tazkirul Quran; M3 ships Ibn Kathir only, D-035), Tier 3
- [x] Reader: Saheeh International footnotes (QF `foot_notes`), shipped inline in D-142
- [x] Today: "Change goal" opens Profile's goal picker at `/profile#goal` (D-056)
- [ ] Today: "Remind me before Ramadan" is hidden; build it as a client-built `.ics` (night before 1 Ramadan, from Intl `islamic-umalqura`) with a remembered on/off state, or keep it hidden
- [x] Today and Journey: "Mark as read" on a juz, kept as its own record on the device (D-057)
- [ ] Toast sits under an open Sheet (the dialog is in the top layer); move toasts into the top layer if a sheet flow needs one
