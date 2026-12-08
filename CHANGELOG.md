# Changelog

All notable changes, newest first. Follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Design tokens (`styles/tokens.css`) taken from the locked boards, and self-hosted fonts: Fraunces, Inter, Noto Naskh Arabic and Aref Ruqaa.
- The content layer: zod schemas, typed loaders and `pnpm content:check`, which also runs in `pnpm check`. `--complete` fails on missing surah files; `--report` prints the writing gap report.
- Drafted content imported from the boards: 114 surah story lines, 19 "story behind it" sets, 9 Journey chapters, 6 Story parts, 10 feelings, 33 duas, page copy and the revelation order. Every item is marked draft.
- Scene paintings (16:9 and 9:16) and Thuluth calligraphy in `public/images/`, registered in `content/images.json` with alt text.
- `components/ui` primitives: Button, IconButton, Icon, Chip, Card, GlassPanel, SegmentedControl, ProgressRing, ProgressBar, Skeleton, DraftLabel, VerseKey, Divider, Sheet, Popover, Tooltip, Toast, EmptyState, ErrorState and CalligraphyTitle.
- The app shell: a floating glass nav with a bottom tab bar on phones, the sunset footer, PaintedHero, and loading, error and not-found states.
- Security headers on every response: CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy and frame denial.
- A noindex `/styleguide` showing every token and primitive.

### Changed

- The placeholder home now uses the app shell until the M2 landing page replaces it.

## [0.1.0] - 2026-12-08 · Live skeleton

### Added

- Project docs: PRD, architecture, design system, content guide, security policy, decisions log, roadmap.
- The locked design reference from Claude Design (15 page boards and 72 states).
- Next.js 16 on Cloudflare Workers (OpenNext) with a KV page cache, live at quranrevelation.org.
- Tooling: strict TypeScript, Biome, Knip, Vitest, Playwright with axe, a pre-push check and secret scan, CI and Dependabot.
