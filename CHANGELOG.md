# Changelog

All notable changes, newest first. Follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.1.1] - 2026-12-08 · Foundations, the Quran Foundation client and the landing page (M1, M2)

### Added

- The landing page at `/`, ported from the Landing board:
  - the desert-night hero with اقرأ, the light rings and the opening sequence (intro, loop once, then the sharp still)
  - a pause control, and the opening skips on scroll or any key
  - "What's inside" with five live demo cards
  - the pinned 23 years with the stats
  - All year, Built with care, and the painted الوحي footer
- `content/landing.json` and `content/media.json`, checked by `content:check`, and `getVerse` in the QF client.
- The Quran Foundation client in `lib/qf` (server-only): a cached client-credentials token, typed getters for chapters, chapter info, verses with words and translation, juz, tafsir, translations, reciters, surah audio with word timings and search, parsed with zod, with timeouts, typed errors and retries on rate limits and server errors.
- `lib/quran/meta.json`, a snapshot of QF chapter metadata (`pnpm qf:snapshot`); `content:check` now bounds-checks every verse key against it and compares the revelation order with QF's.
- `pnpm qf:smoke`, a live check that prints counts only (and `--record` for the redacted test fixtures), and `pnpm warm` with a daily GitHub Actions job.
- `content/site.json` gains the QF resource ids (Saheeh International, Ibn Kathir, Yasser ad-Dussary), the pre-rendered surahs and a `signIn` switch.
- Design tokens (`styles/tokens.css`) taken from the locked boards, and self-hosted fonts: Fraunces, Inter, Noto Naskh Arabic and Aref Ruqaa.
- The content layer: zod schemas, typed loaders and `pnpm content:check`, which also runs in `pnpm check`. `--complete` fails on missing surah files; `--report` prints the writing gap report.
- Drafted content imported from the boards: 114 surah story lines, 19 "story behind it" sets, 9 Journey chapters, 6 Story parts, 10 feelings, 33 duas, page copy and the revelation order. Every item is marked draft.
- Scene paintings (16:9 and 9:16) and Thuluth calligraphy in `public/images/`, registered in `content/images.json` with alt text.
- `components/ui` primitives: Button, IconButton, Icon, Chip, Card, GlassPanel, SegmentedControl, ProgressRing, ProgressBar, Skeleton, DraftLabel, VerseKey, Divider, Sheet, Popover, Tooltip, Toast, EmptyState, ErrorState and CalligraphyTitle.
- The app shell: a floating glass nav with a bottom tab bar on phones, the sunset footer, PaintedHero, and loading, error and not-found states.
- Security headers on every response: CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy and frame denial.
- A noindex `/styleguide` showing every token and primitive.

### Changed

- `/` leaves the app shell for its own route group with the landing nav; the placeholder home is gone.
- Pages built from QF content revalidate every 6 days, within QF's one-week cache limit (D-023).
- The CSP allows audio from QF's two audio hosts.
- GitHub's language stats ignore the design boards (`.gitattributes`).
- The placeholder home now uses the app shell until the M2 landing page replaces it.

## [0.1.0] - 2026-12-08 · Live skeleton

### Added

- Project docs: PRD, architecture, design system, content guide, security policy, decisions log, roadmap.
- The locked design reference from Claude Design (15 page boards and 72 states).
- Next.js 16 on Cloudflare Workers (OpenNext) with a KV page cache, live at quranrevelation.org.
- Tooling: strict TypeScript, Biome, Knip, Vitest, Playwright with axe, a pre-push check and secret scan, CI and Dependabot.
