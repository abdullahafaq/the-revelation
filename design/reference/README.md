# Design reference (locked 8 Dec 2026)

Source: the public artifact "The Revelation · v4" (WyFK51JqMEg8EkqoU1T4Aa), live version `1796715058-8750`, pulled 8 Dec 2026 after the last fix round (Profile fixes). Every file's sha256 matched the artifact's listing.

Exported from the Claude Design prototype "The Revelation · v4". **This is the visual spec, not production code:** it has fake data, simulated audio timing and the Amiri font. Port the markup, spacing and values; take data from `lib/qf` and `content/`.

## Main boards (one per page or shared part)
| Board | What it is |
|---|---|
| `Main.dc.html` | The app shell: nav, routing between pages, demo data. Most screens render through it |
| `Landing.dc.html` | Landing page |
| `Today.dc.html` | Today |
| `QuranIndex.dc.html` | Quran index |
| `Surah.dc.html` | Surah reader |
| `Journey.dc.html` | Journey road |
| `Story.dc.html` | Story mode |
| `Comfort.dc.html` | Feelings (its old name was Comfort) |
| `Duas.dc.html` | Duas |
| `Profile.dc.html` | Profile |
| `Wrapped.dc.html` | Wrapped |
| `Footer.dc.html` | Both footers (painted on the landing page, sunset gradient on app pages) |
| `Logo.dc.html`, `Scene.dc.html`, `SkyPath.dc.html` | The logo, painted scene helper, sky path helper |
| `canvas.json` | Claude Design's canvas layout (which boards sit where) |

## Fonts used by the prototype
Fraunces (display serif), Inter (sans), Noto Naskh Arabic, Reem Kufi, Aref Ruqaa, all from Google Fonts. Amiri Quran is a prototype stand-in: the build uses QF's Uthmani Hafs. Images aren't embedded; the real files are in `public/images/` (copied from the project's `Assets/`).

## States (`states/`)
Each file opens `Main` in one state (D = desktop 1440, M = mobile 390). Use them to see exactly what a screen looks like in that state.

**Ignore** `D-Dark` and `M-Dark` (the app-wide dark appearance was removed; only the reader has a Night theme).

| File | Shows | Main state |
|---|---|---|
| `D-Comfort.dc.html` | Feelings · Sad | `comfort:Sad` |
| `D-Complete.dc.html` | Reader · The end of the surah | `surah:68:complete` |
| `D-Dark-Surah.dc.html` | Reader · Night theme | `surah:68:nightplay` |
| `D-Dark.dc.html` | Today · dark appearance | `today` |
| `D-Dua.dc.html` | Duas · Musa, before Pharaoh | `duas:musa` |
| `D-Duas-Need.dc.html` | Duas · By need | `duas:need` |
| `D-Duas.dc.html` | Duas | `duas` |
| `D-Feelings-Afraid.dc.html` | Feelings · Afraid | `comfort:Afraid` |
| `D-Feelings.dc.html` | Feelings | `comfort` |
| `D-Journey-30.dc.html` | Journey · 30 nights, mushaf order | `journey:mushaf` |
| `D-Journey.dc.html` | Journey · order of revelation, chapters | `journey` |
| `D-Landing.dc.html` | Landing page (first visit, signed out) | `landing` |
| `D-Moment.dc.html` | Surah · The Moment (Al-Alaq) | `surah:96:moment` |
| `D-Onboarding-2.dc.html` | Onboarding · How do you read? | `onboarding:1` |
| `D-Onboarding-Goal.dc.html` | Onboarding · reading goal | `onboarding:2` |
| `D-Onboarding.dc.html` | Onboarding · 1 of 4 | `onboarding` |
| `D-Orders.dc.html` | Explainer · Two orders, rearranged | `orders:2` |
| `D-Palette.dc.html` | Search · ⌘K palette | `palette:ya` |
| `D-Patterns.dc.html` | Journey · Patterns lens | `journey:lens` |
| `D-Profile-Bookmarks.dc.html` | Profile · Bookmarks | `profile:bookmarks` |
| `D-Profile-Journal.dc.html` | Profile · Journal | `profile:journal` |
| `D-Profile-Settings.dc.html` | Profile · Settings | `profile:settings` |
| `D-Profile.dc.html` | Profile · Overview | `profile` |
| `D-Quran-Juz-Ramadan.dc.html` | Quran · juz, Preview Ramadan mode | `quran:juz:ramadan` |
| `D-Quran-Juz.dc.html` | Quran · juz | `quran:juz` |
| `D-Quran-Rev.dc.html` | Quran · revelation order | `quran:revelation` |
| `D-Quran.dc.html` | Quran · mushaf order | `quran` |
| `D-Reading-Tr.dc.html` | Reader · Reading mode, Translation | `surah:68:readingtr` |
| `D-Reading.dc.html` | Reader · Reading mode, Arabic | `surah:68:reading` |
| `D-Share.dc.html` | Wrapped · Your Ramadan, after Eid | `wrapped` |
| `D-Story-1.dc.html` | Story · Part 1 opener | `story:1` |
| `D-Story-3.dc.html` | Story · Part 3 step | `story:3:1` |
| `D-Story-4.dc.html` | Story · Part 4 Hijrah map | `story:4:2` |
| `D-Story-Ayah.dc.html` | Story · Part 1 key ayah | `story:1:2` |
| `D-Story-End.dc.html` | Story · end of Part 2 | `story:2:4` |
| `D-Story-Final.dc.html` | Story · the ending | `story:6:3` |
| `D-Surah-Aa.dc.html` | Reader · Aa settings | `surah:68:aa` |
| `D-Surah-Partial.dc.html` | Reader · a surah still loading (Al-Baqarah) | `surah:2:read` |
| `D-Surah-Play.dc.html` | Reader · Verse by verse, 68:3 playing | `surah:68:playing` |
| `D-Surah-Tafsir.dc.html` | Reader · Tafsir side sheet | `surah:68:tafsir` |
| `D-Surah.dc.html` | Reader · The intro (Al-Qalam) | `surah:68:read` |
| `D-Today-Friday.dc.html` | Today · Friday morning, juz-a-week goal | `today:juz` |
| `D-Today-Normal.dc.html` | Today · normal afternoon, finish in 6 months | `today:months` |
| `D-Today-Predawn.dc.html` | Today · before dawn | `today` |
| `D-Today-Ramadan.dc.html` | Today · Preview Ramadan mode, iftar time | `today:ramadan` |
| `D-Today.dc.html` | Today · countdown to Ramadan, night | `today` |
| `D-Wrapped-Card.dc.html` | Wrapped · share card (1:1 and 9:16) | `wrapped:ramadan:8` |
| `D-Wrapped-Year.dc.html` | Wrapped · Your year with the Quran | `wrapped:year:2` |
| `M-Comfort.dc.html` | 390 · Feelings · Sad | `comfort:Sad` |
| `M-Complete.dc.html` | 390 · The end of the surah | `surah:68:complete` |
| `M-Dark.dc.html` | 390 · Today, dark | `today` |
| `M-Dua.dc.html` | 390 · Duas · Yunus | `duas:yunus` |
| `M-Duas-Need.dc.html` | 390 · Duas · By need | `duas:need` |
| `M-Duas.dc.html` | 390 · Duas | `duas` |
| `M-Feelings.dc.html` | 390 · Feelings | `comfort` |
| `M-Journey-30.dc.html` | 390 · 30 nights | `journey:mushaf` |
| `M-Journey.dc.html` | 390 · Journey | `journey` |
| `M-Landing.dc.html` | 390 · Landing page | `landing` |
| `M-Moment.dc.html` | 390 · The Moment | `surah:96:moment` |
| `M-Onboarding.dc.html` | 390 · Onboarding goal | `onboarding:2` |
| `M-Profile-Settings.dc.html` | 390 · Profile · Settings | `profile:settings` |
| `M-Profile.dc.html` | 390 · Profile | `profile` |
| `M-Quran.dc.html` | 390 · Quran | `quran` |
| `M-Story-Final.dc.html` | 390 · Story, the ending | `story:6:3` |
| `M-Story-Open.dc.html` | 390 · Story, Part 1 opener | `story:1` |
| `M-Story-Step.dc.html` | 390 · Story, a step | `story:5:2` |
| `M-Story.dc.html` | 390 · Story, Hijrah map | `story:4:2` |
| `M-Surah-Play.dc.html` | 390 · Verse by verse, playing | `surah:68:playing` |
| `M-Surah.dc.html` | 390 · Reader intro | `surah:68:read` |
| `M-Today-Ramadan.dc.html` | 390 · Today in Ramadan | `today:ramadan` |
| `M-Today.dc.html` | 390 · Today | `today` |
| `M-Wrapped.dc.html` | 390 · Wrapped, full-screen story | `wrapped` |
