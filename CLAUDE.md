# quranrevelation.org: instructions for Claude Code

**The Revelation: every surah has a story.** The Quran with the context of each surah (when, where, why), read in mushaf, juz or revelation order. Built solo for the BuildGood × LaunchGood buildathon (Quran track), 7–13 Dec 2026. The deadline is **Sun 13 Dec, 11:59 PM EST**.

## Read only what the task needs

| For                            | Read                                                                  |
| ------------------------------ | --------------------------------------------------------------------- |
| What we're building and why    | `docs/PRD.md` (the section for your page)                             |
| How it fits together           | `docs/ARCHITECTURE.md`                                                |
| How it looks and moves         | `docs/DESIGN.md` + the one board in `design/reference/` for your page |
| Editing stories, images, copy  | `docs/CONTENT.md`                                                     |
| What's next / what's done      | `docs/ROADMAP.md`                                                     |
| Why something is the way it is | `docs/DECISIONS.md`                                                   |
| Secrets, auth, headers         | `SECURITY.md`                                                         |

Don't read whole docs "for context". Read the section you need.

## Stack (changing it needs a `docs/DECISIONS.md` entry and the owner's OK)

Next.js App Router · TypeScript strict · CSS Modules + `styles/tokens.css` (no Tailwind) · Motion · zod · Vitest + Playwright + axe · Biome · Knip · pnpm · Node 26 · Cloudflare Workers via `@opennextjs/cloudflare` · Quran Foundation Content API + User APIs (Quran ID).

Next.js 16 has breaking changes from older versions: check `node_modules/next/dist/docs/` before using an API you're unsure of (`AGENTS.md` is written by `next dev`; keep it committed).

## The three rules that matter most

1. **Nothing editable is hardcoded.** Stories, chapter text, duas, feelings, UI copy, image choices and alt text live in `content/` and are read through `lib/content`. Colours, fonts, spacing, radii, shadows and durations live in `styles/tokens.css`. A component never contains a sentence of product copy, a hex value or an image path.
2. **Quran text is never typed, generated or stored by us.** Arabic, translations, tafsir, audio and timings come from the Quran Foundation API by verse key. Our content only _references_ verse keys.
3. **Secrets never reach the browser or git.** QF credentials are read only in server code (`lib/qf/*`, which imports `server-only`). Never read, print or edit `.dev.vars` or `.env*`.

## Code standards

- Layers: `app/` routes are thin → data from `lib/content` (our JSON) and `lib/qf` (Quran Foundation) → logic in pure functions in `lib/` → UI in `components/`. A page never calls `fetch` or reads a file directly.
- Server Components by default. `'use client'` only where there is interaction (audio, hover, scroll, sheets).
- One component per file, named after it, with its `.module.css` beside it. Shared UI primitives live in `components/ui/`.
- No `any`, no `@ts-ignore`, no non-null `!` without a reason in a comment. No commented-out code, no `TODO` without an issue number, no unused exports (Knip fails the build).
- Comments explain _why_, never _what_. No banner comments.
- Every async UI has a skeleton (`loading.tsx` or a Suspense fallback shaped like the content) and an error state.
- Accessibility is part of done: keyboard reachable, visible focus, 44px targets, `lang="ar" dir="rtl"` on Arabic, reduced motion respected.

## Tests (keep them cheap)

- Unit-test **logic**, not content: revelation order, goal maths, heatmap buckets, QF response parsing, the session cookie, sanitising.
- **Never assert content values** (a story's wording, a picture's file name). Content is checked only by `pnpm content:check` (schemas + references), so editing content never breaks a test.
- One Playwright smoke + axe test per page (it loads, no axe violations, the main action works). No pixel snapshots.

## Commands

`pnpm dev` · `pnpm check` (types + lint + dead code + unit + content) · `pnpm test:e2e` · `pnpm content:check` · `pnpm build` · `pnpm preview` (Workers runtime locally) · `pnpm run deploy` · `pnpm warm` (visit all 114 surahs after a deploy)

## Git

- Branch per roadmap item: `feat/reader`, `fix/journey-hairline`, `content/surah-stories`, `docs/readme`.
- Conventional Commits, imperative, one concern each: `feat(reader): play a word on click`, `content(surahs): add Al-Qalam story`.
- PR into `main` using the template, merge with a merge commit (`gh pr merge --merge`), never squash or rebase. `main` is always deployable.
- Never push, deploy, add a dependency or edit `.github/`, `.claude/` or `package.json` scripts without asking the owner.

## Done means

`pnpm check` passes · the page matches its board at 1440 and 390 · axe is clean · skeleton and error states exist · `docs/ROADMAP.md` is ticked · docs touched by the change are updated in the same PR.
