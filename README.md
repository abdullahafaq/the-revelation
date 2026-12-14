<div align="center">

<img src="public/icon-192.png" alt="The Revelation logo: الوحي inside an eight-pointed star" width="96" height="96" />

# The Revelation

**The Quran, as it unfolded.**

[**quranrevelation.org**](https://quranrevelation.org) · [Watch the film](https://youtu.be/xfkgbvakxOs) (4 min)

[![CI](https://github.com/abdullahafaq/the-revelation/actions/workflows/ci.yml/badge.svg)](https://github.com/abdullahafaq/the-revelation/actions/workflows/ci.yml)

</div>

![The Revelation: الوحي over the mountains of Makkah at dawn](docs/screenshots/landing-1440-hero.jpg)

## Why I built this

I've read Al-Qalam many times without knowing it was the second surah ever revealed, at a time when the Prophet ﷺ was being called mad by his own people. Once you know that, you read it completely differently.

Quran apps give you the text. Tafsir gives you the detail. But nothing really walks you through the story: what came down when, where the Prophet ﷺ was, and what was happening around him. So I built that.

The Revelation lets you read the Quran in the order it was revealed, with the context of every surah beside it, over twenty-three years from the cave of Hira to the Farewell Pilgrimage.

## What's inside

- **Journey.** One painted road through 23 years: 114 stops in 9 chapters, lighting up as you read. Switch to mushaf order and it becomes the 30 juz.
- **The reader.** A clean, familiar reader with word-by-word audio, translation and tafsir, plus _the story behind it_ for every surah: when, where and why. Compare three translations side by side, open translation footnotes in place, loop a passage for memorising, and share any ayah as an image.
- **Recite.** Recite any part of the Quran aloud to find the surah and ayah with its story, or practise any surah, juz or page: learn it step by step, recite it from memory, or be tested from anywhere in it. Recognition runs on your device and your voice is never uploaded. Recite in a 604-page Madani mushaf that turns its pages as you go, with the verses you slipped on marked in the margin.
- **Ambient mode.** Pick a surah and listen, full screen over a painting, one ayah at a time, with a queue, short sets and a sleep timer.
- **Across the 23 years.** Who the Quran addresses ("O mankind" in Makkah, "O you who believe" in Madinah), ten themes charted across the years, and all 114 surahs grouped by how they open.
- **Questions Allah asks you.** Twenty-eight of the Quran's direct questions, one at a time, to sit with.
- **They Ask You…** The questions people brought to the Prophet ﷺ, who asked, and how revelation answered.
- **Story.** The life of the revelation in six parts, every step with its source.
- **Feelings and Duas.** Pick how you feel and the Quran answers with the moment each ayah came down; the duas of the prophets and the righteous, and the moment each one was said.
- **Today.** A daily reading that follows the season: Al-Kahf on Fridays, tonight's juz in Ramadan.
- **Profile.** Your road, your year with the Quran, your journal, bookmarks and folders, and a reading goal. No streaks, no points, no pressure.
- **Search and short links.** Press <kbd>⌘K</kbd> to jump to any surah, verse or word, or type `quranrevelation.org/2:255`, `/kahf` or `/juz/30`.

See [every feature in one list](https://quranrevelation.org/features).

## Built on the Quran Foundation

| API                  | What I use it for                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Content API          | Arabic text, translations and their footnotes, Ibn Kathir tafsir, recitations, word-by-word audio and timings, search |
| Quran ID (OAuth 2.0) | Optional sign-in. Everything works without an account                                                                 |
| User APIs            | Bookmarks and folders, Continue, reading goals, notes, activity days and preferences, synced with quran.com           |

**I never type, generate or store Quran text.** Every verse comes straight from the Quran Foundation. The stories are my own summaries of the classical sources, and each one names its source. If you spot a mistake, please [email report@quranrevelation.org](mailto:report@quranrevelation.org) and I'll fix it. [How I source the stories](https://quranrevelation.org/sources).

## Under the hood

Next.js (App Router) · TypeScript · CSS Modules · Motion · zod · Cloudflare Workers (OpenNext) · Vitest · Playwright + axe

Want the details? [Architecture](docs/ARCHITECTURE.md) · [Design system](docs/DESIGN.md) · [Decisions](docs/DECISIONS.md) · [Roadmap](docs/ROADMAP.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md)

## Made with AI, honestly

I designed it in Claude Design and built it with Claude Code; a few later features were built with Antigravity and reviewed by Claude Code and me. The paintings were made with Gemini. On-device recitation uses the open-source Tilawa engine. Every design choice, story and source was picked and checked by me.

## Credits

Quran text, translation, tafsir, recitations and fonts: [Quran Foundation](https://quran.foundation). Revelation order: Tanzil. On-device recitation: Tilawa. Stories drawn from Ibn Hisham's _Sirah_, Sahih al-Bukhari, Sahih Muslim, Tafsir Ibn Kathir and Ibn Ashur's _al-Tahrir wa al-Tanwir_.

Built in one week for the **BuildGood × LaunchGood** buildathon (7 to 13 December 2026), Quran track.

## Copyright

© 2026 abdullahafaq. All Rights Reserved. This repository is public only for hackathon judging. Please don't copy, modify, distribute or use this code without my permission.
