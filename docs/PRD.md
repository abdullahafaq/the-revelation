# Product requirements: The Revelation

**One line:** every surah has a story. The Quran with the context behind each surah (when, where, why, and what was happening), with reading built on top.

## Who it's for

- **Muslims who read the Quran but don't know its story:** they've read Al-Qalam but don't know it was the second revelation, or why.
- **Regular readers** who want quran.com's familiar reader plus the context.
- **New and returning Muslims** who need a way in that isn't a 600-page wall of text.

## The problem

Quran apps give you the text, and tafsir gives you the detail, but nothing gives you the **story**: the order things were revealed, the events around them, and the people involved. Readers lose the thread, and with it the meaning and the motivation.

## Principles (non-negotiable)

1. **Trusted text only.** Quran text, translation, tafsir and audio come verbatim from the Quran Foundation. No AI tafsir.
2. **Our stories are sourced and honest.** Each one names its classical source and shows "Draft · needs scholar review" until reviewed. Revelation order is labelled "one traditional order (Tanzil)". "Report an error" appears everywhere.
3. **No hasanat, points, streaks or rankings.** Completion moments, never scores.
4. **No depictions of people or prophets.** Paintings show places and light only.
5. **Everything works signed out.** Quran ID is an optional sign-in that syncs.
6. **Familiar where it matters.** The reader follows quran.com's system so readers feel at home.

## Pages and must-haves

Every page uses the design system in `docs/DESIGN.md`, and has its board in `design/reference/`.

| Page         | Route                           | Must have                                                                                                                                                                                                                                                                                                                         |
| ------------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Landing      | `/`                             | Night hero with the اقرأ calligraphy and the opening sequence; what's inside (5-card bento); the 23 years (5 stops); painted الوحي footer                                                                                                                                                                                         |
| Onboarding   | `/welcome`                      | Pick an order (revelation / mushaf / juz) and a goal; optional Quran ID; skippable                                                                                                                                                                                                                                                |
| Today        | `/today`                        | The hero follows the time of day; today's reading + Continue; the Journey road card; the season card (Ramadan countdown / tonight's juz / Al-Kahf on Fridays); the story of the day                                                                                                                                               |
| Quran index  | `/quran`                        | 114 surahs in revelation / mushaf / juz order; read checks; Story tags; Continue                                                                                                                                                                                                                                                  |
| Surah reader | `/quran/[surah]`                | quran.com's anatomy in our skin: intro with "The story behind it", the bismillah, verse rows (play, bookmark, copy, share, note), word hover and word audio, Tafsir / Lessons / Reflections side sheet, Reading mode, a player hidden until play, Aa settings, the end-of-surah block with the goal card. Keyboard: space, ←/→, B |
| Journey      | `/journey`                      | One continuous painted road (sideways on desktop, down on mobile), 9 chapters, three stop states, the chapter list panel, the Revelation / Mushaf switch                                                                                                                                                                          |
| Story        | `/story`                        | The 23 years in 6 parts with sourced steps, a key ayah per part, the timeline, ending on أكملت + 5:3                                                                                                                                                                                                                              |
| Feelings     | `/feelings`, `/feelings/[slug]` | A grid of feelings; each answered only from the Quran: 3 ayahs with their occasion stories + 1 prophet's dua                                                                                                                                                                                                                      |
| Duas         | `/duas`                         | Quran-only duas: the prophets' timeline grouped by person, then By need                                                                                                                                                                                                                                                           |
| Profile      | `/profile`                      | Your road, 4 stats, the year heatmap (no streaks), chapters, this week, journal, bookmarks, settings                                                                                                                                                                                                                              |
| Wrapped      | `/wrapped`                      | "Your year with the Quran" as a story of cards; reflections never on share cards                                                                                                                                                                                                                                                  |
| Search       | in the nav                      | QF Search API: surah names, verse keys, words                                                                                                                                                                                                                                                                                     |

## Quran Foundation integration

- **Content API (required by the track):** chapters, verses by chapter, translations (Saheeh International), tafsir (Ibn Kathir), recitations and word-by-word with timings, search.
- **Quran ID + User APIs (scored):** bookmarks, reading sessions (Continue), goals, notes / reflections, activity days (the heatmap), preferences. Signed out, the same features use `localStorage`, and sign-in offers to sync.

## Out of scope (this week)

Native apps, our own database, push notifications (reminders become calendar files or are hidden), Kids mode, dark mode for the whole app (only the reader has Night), languages other than English.

## Cut order if time runs short

Follow the priority tiers in `docs/ROADMAP.md`: Tier 3 goes first (Wrapped → Patterns → mushaf order on Journey → onboarding down to one screen → the Profile heatmap), then Story, then Profile. Tier 1 is never cut.

## Success = the judging criteria

Useful · Works · Clear · Creative · the Quran track question (each 1–5), plus Best Design. In practice: a live link that never breaks on the demo path, a 4-minute video, and a README a judge understands in 30 seconds.
