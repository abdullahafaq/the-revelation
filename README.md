<div align="center">

# The Revelation

**The Quran, as it unfolded.**

[![CI](https://github.com/abdullahafaq/the-revelation/actions/workflows/ci.yml/badge.svg)](https://github.com/abdullahafaq/the-revelation/actions/workflows/ci.yml)

The Quran with the context behind each surah (when, where, why, and what was happening), read in the order it was revealed.

[**quranrevelation.org**](https://quranrevelation.org) · [How it's built](docs/ARCHITECTURE.md)

Built in one week for the **BuildGood × LaunchGood buildathon** (7–13 Dec 2026), Quran track.

</div>

---

## Why

Most of us have read Al-Qalam without knowing it was the second revelation, sent to a Prophet ﷺ being called mad by his own people. Quran apps give you the text and tafsir gives you the detail, but nothing walks you through **the story**: what was revealed when, and why. The Revelation does.

## What's inside

- **Journey:** one painted road through 23 years of revelation, 114 stops in 9 chapters, lit as you read.
- **Surah reader:** the familiar quran.com layout, plus "The story behind it". Word-by-word audio, tafsir, and a reading mode.
- **Story mode:** the life of the revelation in six parts, each step sourced.
- **Feelings:** pick what you feel, and the Quran answers: three ayahs with their occasions, and a dua a prophet made.
- **Duas:** the duas of the prophets in the Quran, and the moment each was said.
- **Today and Profile:** a daily reading that follows the season (Al-Kahf on Fridays, tonight's juz in Ramadan), your road, and your year with the Quran. No streaks, no points.

<!-- Screenshots and GIF go here in M6 -->

## Built on the Quran Foundation

| API                  | Used for                                                                                                                |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Content API          | Arabic text, Saheeh International translation, Ibn Kathir tafsir, recitations, word-by-word audio and timings, search   |
| Quran ID (OAuth 2.0) | Optional sign-in: everything works without it                                                                           |
| User APIs            | Bookmarks, reading sessions (Continue), goals, notes and reflections, activity days, preferences, synced with Quran.com |

Quran text is never written, generated or stored by us. Our stories cite their classical sources and are marked as drafts until reviewed by a scholar.

## Stack

Next.js (App Router) · TypeScript · CSS Modules · Motion · zod · Cloudflare Workers (OpenNext) · Vitest · Playwright + axe

## Run it locally

```bash
pnpm install
cp .dev.vars.example .dev.vars   # add your Quran Foundation client credentials
pnpm dev
```
`pnpm check` runs types, lint, dead-code, unit and content checks.

## Project docs

[Product](docs/PRD.md) · [Architecture](docs/ARCHITECTURE.md) · [Design system](docs/DESIGN.md) · [Editing content](docs/CONTENT.md) · [Decisions](docs/DECISIONS.md) · [Roadmap](docs/ROADMAP.md) · [Security](SECURITY.md)

## Built with AI, honestly

Designed in Claude Design and built with Claude Code (Claude Opus); paintings made with Gemini and Veo. Every design decision, story and source was chosen and checked by a human.

## Credits

Quran text, translation, tafsir and recitations: [Quran Foundation](https://quran.foundation). Quran fonts provided by [Quran Foundation](https://quran.foundation/). Revelation order: Tanzil. Stories are drawn from Ibn Hisham's _Sirah_, Sahih al-Bukhari and Tafsir Ibn Kathir.

## Copyright

© 2026 abdullahafaq. All Rights Reserved. This repository is made public solely for hackathon evaluation. Copying, modifying, distributing, or using this code without explicit permission is prohibited.
