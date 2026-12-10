# M5 · Search (`feat/search`) handoff

## What shipped

- **⌘K command palette** (`components/search/SearchProvider.tsx`, `components/search/SearchPalette.tsx`, `components/search/SearchPalette.module.css`), mounted in `app/(app)/layout.tsx`.
  - Opens from the nav search button, `⌘K` / `Ctrl+K`, or `/` outside editable fields when no other modal is open.
  - Native `<dialog>` (`showModal()`) in the top layer; 660 px frosted-glass modal at 14vh on desktop (`D-Palette`), full-height sheet with `Cancel` on mobile (`< 744px`).
  - Proper `role="combobox"` + `aria-activedescendant` + `role="listbox"` / `role="option"` + polite live region; `↑`/`↓`, `Enter`, `Esc` (restores focus to trigger), 44 px+ targets, reduced motion & reduced transparency respected, reader Night theme tokens supported.
- **Instant local matching** (`lib/search/query.ts`, `lib/search/match.ts`, `lib/search/results.ts`):
  - Shared Latin/Arabic normaliser extracted into `lib/quran/normalise.ts` (reused by `lib/quran/index-view.ts`).
  - Parses juz (`juz 12`, `j12`, `para 12`, Arabic-Indic digits), numeric verse keys (`2:255`, `2 255`), surah numbers (`18`), named verse keys (`Al-Baqarah 255`, `baqarah 255`, `البقرة 255`), surah names/meanings/Arabic (with bounded Damerau-Levenshtein fuzzy matching for small typos), Journey chapters, Story parts, pages and Profile shortcuts.
  - All ayah links use `readerHref()`, Story links use `storyPartHref()`, and "Why two orders?" uses `ORDERS_EXPLAINER_HREF`.
  - "Tonight · Juz n" appears only in Ramadan or `?preview=ramadan`. Kids mode and app-wide theme switch are not ported.
- **Live QF routes** (credentials server-side only in `lib/qf/*`, never in KV):
  - `GET /api/search/chapters` (`force-dynamic`, `public, max-age=86400`): live surah names, Arabic names and meanings from QF Content `/chapters`, prefetched on hover/focus of the nav search button. Numbers, verse keys and juz still resolve from `meta.json` if it hasn't loaded or fails.
  - `GET /api/search?q=` (`force-dynamic`, `public, max-age=300`): zod-validated 1–100 chars, calls `lib/qf/content.search()` (which strips highlight HTML & entities with `htmlToText`), filtered to up to 10 valid ayah matches via `lib/search/qf-results.ts`.
  - Palette debounces 250 ms for 3+ char text queries, aborts in-flight fetches on new input/close, shows up to 5 word matches under "In the Quran" with verse-key badges and full wrapped translation text (never truncated), 2 skeleton rows while loading, and a quiet error + Try again that keeps local matches visible.
- **`/search` no-JS fallback page** (`app/(search)/search/page.tsx`, `page.module.css`, reusing `(app)/layout.tsx` without `loading.tsx` so complete HTML renders with JS disabled): plain app-shell page (no hero), `force-dynamic`, `noindex`, GET form, same `buildLocalResults` + up to 10 QF word results.
- **Content & config**: `content/search.json` (badges, defaults, pages, shortcuts) validated by `pnpm content:check`; all strings in `content/copy/en.json` → `search`.

## Decisions & merge notes

- Decision recorded as **D-065** in `docs/DECISIONS.md` (inside the reserved D-065–D-074 range).
- Shared files touched: `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/ARCHITECTURE.md`, `CHANGELOG.md`, `components/layout/Nav.tsx`, `components/layout/NavBar.tsx`, `app/(app)/layout.tsx`, `content/copy/en.json`.
- Feelings and Duas appear as page rows in `content/search.json` (`defaults` and `pages`), with no per-feeling rows; once `feat/feelings` merges, those links resolve cleanly.
