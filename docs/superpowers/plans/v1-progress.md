# v1 Features Build Progress (`feat/v1-features`)

**Branch:** `feat/v1-features` (worktree `/Users/abd/dev/abdullahafaq/TheRevelation/qr-features`)
**Last full `pnpm check`:** GREEN (185/185 test files, 1,455/1,455 tests, 0 TypeScript/Biome/Knip errors, `content:check` 114/114 surahs, 0 warnings)
**Pushed:** No (per rules; local commits only)

---

## Completed Items (Parts A & B)

| Item | Status | Commit | Decision | Screenshots (`docs/screenshots/v1/`) | Notes / Anything Partial or Unsure |
| --- | --- | --- | --- | --- | --- |
| **A1** Report by email | Done | `3d8ab86` | D-127 | — | `content/site.json` footer report link is `mailto:report@quranrevelation.org`. Added pure `reportHref()` (`lib/report/report-href.ts`) + unit tests (`report-href.test.ts`), RFC-6068 percent-encoding (`%20`, never `+`). Wired into `SurahEnd`, `ReaderSheet`, `VerseRow`, `DuaReading`, `TheyAskList`, `FeelingsGrid`, `FeelingReading`, `BuiltWithCare`, `/privacy`, `/sources`. Added "Report a text or translation issue" to `VerseMenu` with active translation name. Removed `target="_blank"` on `mailto:` links. |
| **A2** Keep auto-translate off Quran text | Done | `77e0655` | D-128 | — | Added `translate="no"` and `className="notranslate"` to `ArabicLine`, `VerseRow` (Arabic + translation), `ReadingView`, `Moment`, `AmbientPlayer`, `Bismillah`, `ReaderSheet` (verse + word Arabic), `MushafPageSheet`, `AyahText` (covers Duas, Feelings, They Ask You, Story), `FoundCard`, `WaitReel`, `BookmarkItem`, and landing `ReaderCard` / `FeelingsCard`. |
| **A3** One player at a time | Done | `d52d7c2` | D-129 | — | Added `lib/audio/audio-channel.ts` + unit tests (`audio-channel.test.ts`) using feature-detected `BroadcastChannel('rv-audio')`. Wired into `useRecitation` (`lib/reader/use-recitation.ts`), covering both the reader player and ambient player across tabs and instances. |
| **A4** Tab title shows what's playing | Done | `c84fb1d` | D-130 | — | Added `usePlayingTitle` (`lib/reader/use-playing-title.ts`) mounted in `Reader.tsx` for both reader and ambient playback. Uses `surah.playingTabTitle` from `content/copy/en.json` (`▶ {surah} {key} · The Revelation`) and restores original title on pause, stop, or unmount. |
| **A5** Keep screen awake | Done | `f7ed412` | D-131 | — | Updated `MushafClient.tsx` to hold `useWakeLock(true)` while open (in addition to `ReciteClient` holding it while listening). Updated `lib/reader/use-wake-lock.ts` to explicitly release on `document.visibilityState === 'hidden'` and re-acquire when visible. |
| **A6** Resume each surah where you left it | Done | `aefb088` | D-132 | — | Extended `ProgressStore` (`lib/progress/keys.ts` → `rv:v1:positions`, `types.ts`, `local-store.ts`, `quran-id-store.ts`) with `getSurahPositions()` and `saveSurahPosition(surah, ayah)` + unit tests. `Reader.tsx` saves alongside `saveSession`, shows "Continue at {surah}:{ayah}" (`surah.continueAt`) when reopened without a URL hash, scrolls on click, and auto-hides after click or 8 s. |
| **A7** Keyboard shortcuts sheet | Done | `87a3cf2` | D-133 | `a7-shortcuts-1440.png`, `a7-shortcuts-390.png` | Extended `readerKeyAction` (`lib/reader/keys.ts` + `keys.test.ts`) with `J`/`K`, `T` (tafsir), `R` (`/recite`), `?` (help) while keeping `Space`, `←`/`→`, `B`, `Esc`. Created `content/shortcuts.json` + `lib/content/shortcuts.ts` (registered in `scripts/content-check.ts`). Created frosted-glass `<dialog>` `components/ui/ShortcutsDialog.tsx` wired into both `Reader` and `MushafClient`. Guarded against typing in inputs/`contentEditable` and open modals (`MODAL_OPEN`). |
| **A8** Gentle polish motion | Done | `2de8789` | D-134 | — | Unified `Popover` and `VerseMenu` entry to fade + 6 px rise (`--dur-base`, `--ease-out`, fade-only under reduced motion). Removed hover image scaling on `ExploreGrid` cards so paintings stay still. Added explicit `prefers-reduced-motion: reduce` guards to interactive `Card` and `DuaCard` hover/press transforms. |
| **B1** Explore menu on hover (desktop) | Done | `43c9f45` | D-135 | `b1-explore-menu-1440.png`, `b1-explore-grid-1440.png`, `b1-explore-grid-390.png` | Added `categories` (`Quran`, `Heart`, `Practise`), `icon`, `grid: false` (for `mushaf`), and new cards for `across` (`/across`) and `questions` (`/questions`) to `content/explore.json` + `lib/content/schemas.ts`. Added `/across` and `/questions` to `content/site.json` → `nav` → `explore.children`. Built frosted ivory glass multi-column dropdown in `NavBar.tsx` with 120 ms hover intent, 200 ms leave delay, CSS hover bridge, full keyboard nav (Enter/Space navigate to `/explore`, ArrowDown opens and focuses, Arrows move, Escape closes & returns focus). Phone tab bar unchanged. |
| **B2** Coming soon on iPhone | Done | `9b11f64` (screens refreshed in `0202191`) | D-136 | `b2-iphone-1440.png`, `b2-iphone-390.png` | Added `ComingSoonIphone` (`components/landing/ComingSoonIphone.tsx`) after `BuiltWithCare` in `app/(marketing)/page.tsx`. Pure CSS iPhone frames in a −6° / 0° / +6° fan on desktop (centre forward), single centred device on phones, neutral "Coming soon to the App Store" pill, `Reveal` + CSS scroll-driven parallax (`animation-timeline: view()`), reduced-motion safe. Captured 4 real 390×844 screenshots from local dev server (hiding `nextjs-portal` dev badge), converted with `cwebp` (39–89 KB each, all ≤150 KB) into `public/images/app/screen-{today,kahf,mushaf,journey}.webp`, registered in `content/images.json` and `content/landing.json`. |

---

## Decision Numbers Used

- **Used in this session:** `D-127` through `D-136` (all in `docs/DECISIONS.md` and `CHANGELOG.md`).
- **Next decision number to use:** **`D-137`** (for C1).

---

## QF API Facts Learned / Confirmed

- **Endpoints & scopes** (confirmed from `docs/ARCHITECTURE.md` & existing `lib/qf/*`):
  - Content API base: `https://apis.quran.foundation/content/api/v4` with headers `x-auth-token` and `x-client-id`.
  - Search API: `GET /search/api/v1/search?mode=quick&query=&get_text=1&highlight=1&translation_ids=20` (scope `search`).
  - Translations list: `GET /content/api/v4/resources/translations?language=en`.
  - Currently configured in `content/site.json` → `quran.translations`:
    - `20` = Saheeh International (default)
    - `85` = Abdel Haleem
    - `19` = Pickthall
    - `22` = Yusuf Ali
    - `84` = T. Usmani
    - `203` = Hilali & Khan
    - **Note for C3:** The Clear Quran is NOT in `content/site.json` yet — verify its ID live from QF `/content/api/v4/resources/translations?language=en` (usually `131`, Dr. Mustafa Khattab, The Clear Quran) before adding it to `content/site.json`.
  - **Note for C4 (Footnotes):** Current `lib/text/html-to-text.ts` strips footnote markers (`<sup foot_note=...>`); QF serves footnotes via `/content/api/v4/foot_notes/{id}` (verify exact endpoint and `translation_fields` / `translations` response shape against QF live API or `lib/qf/schemas.ts`).
  - **Local `.dev.vars`:** `pnpm dev` loads `.dev.vars` automatically ("Using secrets defined in .dev.vars"), so live QF calls work in local dev and scripts (never read, print, or edit `.dev.vars`).

---

## Gotchas Hit & How We Solved Them

1. **Git worktree outside sandbox:** Because `.git` in `/Users/abd/dev/abdullahafaq/TheRevelation/qr-features` is a gitfile pointing to the parent repo outside the sandbox, `git` commands need `BypassSandbox: true`. Normal checks (`pnpm typecheck`, `pnpm lint`, `pnpm knip`, `pnpm test`, `pnpm content:check`, `pnpm format`) all run fast and cleanly inside the sandbox.
2. **`PROGRESS_KEYS` strict regex test:** `lib/progress/local-store.test.ts` asserts every key in `PROGRESS_KEYS` matches `/^rv:v1:[a-z]+$/` (single lowercase word, **no hyphens**). Use `'rv:v1:positions'`, not `'rv:v1:surah-positions'`.
3. **Knip strict unused-export check:** `pnpm knip` fails on ANY unused exported function, const, type, or interface (including internal helper interfaces in components). Keep helper types unexported unless imported elsewhere.
4. **`content:check` unknown content files:** Every new JSON file added to `content/` MUST be loaded in `scripts/content-check.ts` with its zod schema, or `pnpm content:check` emits a warning (`not a known content file`). Also remember to update `lib/content/references.test.ts` fixture whenever adding required fields to `exploreSchema` or `landingSchema`.
5. **`content/copy/en.json` flat 2-level schema:** `copySchema` is `z.record(z.string(), z.record(z.string(), text))` (strictly 2 levels of string → string). Structured arrays/objects belong in their own `content/*.json` file (like `content/shortcuts.json`, `content/across.json`, `content/questions.json`), with text labels referenced from `content/copy/en.json`.
6. **Playwright in scratch scripts:** Node ESM scripts outside the repo root cannot bare-import `@playwright/test`; use `createRequire(join(process.cwd(), 'package.json'))('@playwright/test')`. Also inject `nextjs-portal { display: none !important; }` when capturing marketing screenshots from `next dev` so the Next.js dev badge doesn't appear.
7. **`Chapter` field name:** In `lib/qf/types.ts`, the surah number field on `Chapter` is `chapter.number` (not `chapter.id`).

---

## Exact Next Step

**Start Part C at C1 ("Across the 23 years").**

### What Part C already has ready from Part B:
- `content/explore.json` already has the `across` (`/across`, `scene.arafat-morning`) and `questions` (`/questions`, `scene.hero-dawn`) cards and dropdown entries under **Quran**, and `content/site.json` already lists `"/across"` and `"/questions"` in `nav` → `explore.children` (so the Explore nav pill highlights automatically on both routes).
- **Hidden-page wiring (D-036 / D-037) for C1 (`/across`) and C2 (`/questions`):**
  - Add `across: '/across'` and `questions: '/questions'` to `HIDDEN_PAGES` in `lib/routes/hidden-pages.ts` (which automatically wires `next.config.ts` rewrites, `proxy.ts`, and `scripts/warm.ts`).
  - Place the pages at `app/(app)/cached/across/[view]/page.tsx` and `app/(app)/cached/questions/[view]/page.tsx` (copying `app/(app)/cached/they-ask/[view]/page.tsx` exactly, including `loading.tsx`, `error.tsx`, `revalidate = 518400`, `dynamicParams = true`, `generateStaticParams = () => []`, `HIDDEN_PARAM` check).
  - Add both to `lib/seo/sitemap.ts` (and update `lib/seo/sitemap.test.ts` count) and `public/llms.txt`.
  - Add `across: "scene.arafat-morning"` and `questions: "scene.hero-dawn"` (or read from `content/across.json` / `content/questions.json`) for their painted heroes.
- **Playwright e2e:** Remember to add one Playwright smoke + axe spec per new page (`/across`, `/questions`), and run them once at the very end under the `/tmp/qr-e2e.lock` lock.
- **Remember:** Update `docs/ROADMAP.md` at the end along with D-137+ entries and `CHANGELOG.md`.
