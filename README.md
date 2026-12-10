<div align="center">

<img src="public/icon-192.png" alt="The Revelation logo: الوحي inside an eight-pointed star" width="96" height="96" />

# The Revelation

**The Quran, as it unfolded.**

[**quranrevelation.org**](https://quranrevelation.org)

[![CI](https://github.com/abdullahafaq/the-revelation/actions/workflows/ci.yml/badge.svg)](https://github.com/abdullahafaq/the-revelation/actions/workflows/ci.yml)

</div>

![The Revelation: الوحي over the mountains of Makkah at dawn](docs/screenshots/landing-1440-hero.jpg)

## Why I built this

I've read Al-Qalam many times without knowing it was the second surah ever revealed, sent to a Prophet ﷺ whose own people were calling him mad. Once you know that, you read it completely differently.

Quran apps give you the text. Tafsir gives you the detail. But nothing really walks you through the story: what came down when, where the Prophet ﷺ was, and what was happening around him. So I built that.

The Revelation lets you read the Quran in the order it was revealed, with the context of every surah beside it, over twenty-three years from the cave of Hira to the Farewell Pilgrimage.

## What's inside

- **Journey.** One painted road through 23 years: 114 stops in 9 chapters, lighting up as you read. Switch to mushaf order and it becomes the 30 juz.
- **The reader.** A clean, familiar reader with word-by-word audio, translation and tafsir, plus _the story behind it_ for every surah: when, where and why.
- **Story.** The life of the revelation in six parts, every step with its source.
- **Feelings.** Pick how you feel and the Quran answers: three ayahs, each with the moment it came down, and a dua a prophet made.
- **Duas.** The duas of the prophets in the Quran, and the moment each one was said.
- **Today.** A daily reading that follows the season: Al-Kahf on Fridays, tonight's juz in Ramadan.
- **Profile.** Your road, your year with the Quran, your journal and bookmarks, and a reading goal. No streaks, no points, no pressure.
- **Search.** Press <kbd>⌘K</kbd> to jump to any surah, verse or word.

## Built on the Quran Foundation

| API                  | What I use it for                                                                                                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Content API          | Arabic text, Saheeh International translation, Ibn Kathir tafsir, recitations, word-by-word audio and timings, search |
| Quran ID (OAuth 2.0) | Optional sign-in. Everything works without an account                                                                 |
| User APIs            | Bookmarks, Continue, reading goals, notes, activity days and preferences, synced with quran.com                       |

**I never type, generate or store Quran text.** Every verse comes straight from the Quran Foundation. The stories are my own summaries of the classical sources, and each one names its source. If you spot a mistake, please [report it](https://github.com/abdullahafaq/the-revelation/issues/new?template=content-error.yml) and I'll fix it. [How I source the stories](https://quranrevelation.org/sources).

## Under the hood

Next.js (App Router) · TypeScript · CSS Modules · Motion · zod · Cloudflare Workers (OpenNext) · Vitest · Playwright + axe

Want the details? [Architecture](docs/ARCHITECTURE.md) · [Design system](docs/DESIGN.md) · [Decisions](docs/DECISIONS.md) · [Roadmap](docs/ROADMAP.md) · [Security](SECURITY.md)

## Made with AI, honestly

I designed it in Claude Design and built it with Claude Code. The paintings were made with Gemini. Every design choice, story and source was picked and checked by me.

## Credits

Quran text, translation, tafsir, recitations and fonts: [Quran Foundation](https://quran.foundation). Revelation order: Tanzil. Stories drawn from Ibn Hisham's _Sirah_, Sahih al-Bukhari, Sahih Muslim and Tafsir Ibn Kathir.

Built in one week for the **BuildGood × LaunchGood** buildathon (7 to 13 December 2026), Quran track.

## Copyright

© 2026 abdullahafaq. All Rights Reserved. This repository is public only for hackathon judging. Please don't copy, modify, distribute or use this code without my permission.
