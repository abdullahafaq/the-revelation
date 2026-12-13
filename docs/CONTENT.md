# Editing content

Everything a reader sees that isn't Quran text lives in `content/` as JSON, or in `public/images/` as image files. To change a story, a picture, a dua's note or a line of page copy, you edit **one file**. You never touch a component, and no test breaks: content is checked only by `pnpm content:check`, which runs in about a second.

## Where things live

| What                                              | File                                                    | Shape (validated by `lib/content/schemas.ts`)                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A surah's story, painting and chapter             | `content/surahs/068.json` (one file per surah, 001–114) | `{ "number", "status", "line", "short"?, "chapter", "image", "behind": [{ "text", "source", "verses"? }], "moment"? }`                                                                                                                                                                                                                                                                                           |
| Journey chapters (9)                              | `content/journey/chapters.json`                         | id, title, short?, years, start/end (year bounds), Arabic title, calligraphy and scene image keys, story part, one-line description                                                                                                                                                                                                                                                                              |
| Journey stretches (6, the juz road)               | `content/journey/stretches.json`                        | id, j0 and j1 (the first and last juz), fromSurah and toSurah (the surahs its "Al-Fatihah to An-Nisa" line runs between; QF gives the names), scene image key. Checked: together they cover juz 1–30 once, in order; fromSurah is in juz j0 and toSurah in juz j1                                                                                                                                                |
| Story mode (6 parts)                              | `content/story/parts.json`                              | part, title, years, place, calligraphy and scene keys, surahs, intro, a source link, key ayah, steps (`step`, `ayah`, `map`) with sources                                                                                                                                                                                                                                                                        |
| Feelings                                          | `content/feelings/<slug>.json` + `feelings/index.json`  | the Arabic word, three ayah keys with their occasion (`story` or `about`) and source, and its dua (`verses`, `who`, `context`, `link` to `duas.json` when it's there). `index.json` sets which feelings show, in order, and is also the list of slugs `/feelings/<slug>` answers for (anything else is a 404)                                                                                                    |
| Duas                                              | `content/duas.json`                                     | `duas` (ayah key, title, who, when, note, source?, `needsOnly`: listed under a need only), `needs` (each lists dua ids), `people` (each lists dua ids, `also` for duas that are theirs but not on their timeline, `salutation` for ﷺ, `startsSupporters` for the "those who stood with them" heading). A dua opens at `/duas#<id>`. The page's hero is `heroes.duas` and `heroes.duasCalligraphy` in `site.json` |
| Every image                                       | `content/images.json`                                   | key → `{ "src", "portrait"?, "width", "height", "base"?, "alt", "focal"? }` (`base`: the painting's top colour, shown until it loads)                                                                                                                                                                                                                                                                            |
| Page copy (headings, buttons, empty states)       | `content/copy/en.json`                                  | keyed by page, then element; `{name}` marks a value filled in at runtime                                                                                                                                                                                                                                                                                                                                         |
| Error pages (site-wide crash, report link)        | `content/errors.json`                                   | small on purpose: it ships to every browser. `siteName` and `report.to` must match `site.json`; `{url}` and `{digest}` are filled in at runtime                                                                                                                                                                                                                                                                  |
| Site details (name, nav with icons, footer links) | `content/site.json`                                     | name, tagline, nav, footer links, `signIn` (shows Sign in links), `quran` (QF translation, tafsir and default reciter ids, and `hiddenReciters`, D-033)                                                                                                                                                                                                                                                          |
| Revelation order                                  | `content/revelation-order.json`                         | the Tanzil order. Edit only with a source.                                                                                                                                                                                                                                                                                                                                                                       |
| Juz names (30)                                    | `content/juz.json`                                      | `{ "juz", "nameFrom": "2:142", "word", "words"?, "transliteration" }`: points at the words of the ayah that name the juz (Quran text is never stored here; the page fetches it from QF). Traditional names follow the older juz division, so a few (juz 4, 7, 11, 20, 21, 23) point a few ayahs outside QF's ranges; that's expected                                                                             |
| The landing page                                  | `content/landing.json`                                  | link targets, hero still and calligraphy, the story surah and its title, the reader ayah key, feeling slugs, Wrapped slides, demo numbers                                                                                                                                                                                                                                                                        |
| Today                                             | `content/today.json`                                    | `dateLocale`; `periods` (`id`, `from` "HH:MM", `scene`, `ink`: the hero's text colour on it); `greetings` (`from`, a `copy` key in `today`); `countdownDays`; `fridaySurah`; `countdownSurah`; `storyOfDay` (surahs in pick order, each needs a moment, a short line and a story behind it); `feelings` (chip slugs); `seasonScene`; `reflectSurah`; `links`                                                     |
| Discover page and its nav menu (`/explore`)       | `content/explore.json`                                  | `hero` (scene key), `cards` (`id`, `href`, `icon`, `image`, `title`, `meta`, `description`, optional `hidden`) and `categories`: the labelled rows, in order, each with a `title`, a one-line `lead` (page only) and its card ids. The page and the desktop menu both read `categories`                                                                                                                                                                        |
| They Ask You…                                     | `content/they-ask.json`                                 | `questions` (`id`, `verses`: one or more verse keys, `topic`, `question`, `asker`, `context`, `source`, `note`: string or `null`). Ordered automatically by revelation order of the first verse's surah, then by ayah. No Quran text is stored here                                                                                                                                                              |
| Videos                                            | `content/media.json`                                    | key → `{ "src", "type", "width", "height", "note" }` (currently empty `{}`; the landing hero uses a still painting, D-071)                                                                                                                                                                                                                                                                                       |

The surah, chapter, story, feeling and dua drafts were imported from the design boards on 8 Dec (M1), so nothing had to be retyped.

**Quran text is never in these files.** Content refers to verses by key (`"68:4"`, or `"68:1-7"` for a range), and the app fetches the Arabic, the translation and the audio from the Quran Foundation.

## The status flag

Every surah story, Journey chapter, Story part, feeling and dua has `"status": "draft" | "reviewed"` for internal tracking (no draft pill is shown in the UI, D-074). Only the owner changes it to `reviewed`.

## Common changes

**Change a surah's story:** edit `line` (the one sentence on cards) and/or `behind` (the paragraphs in "The story behind it") in `content/surahs/NNN.json`. Each paragraph carries its own `source`, e.g. `"Ibn Hisham, Sirah"` or `"Sahih al-Bukhari 4953"`.

**Swap a picture:**

1. Put the new file in `public/images/scenes/` (WebP quality ~82, 16:9 at 2000×1125 plus 9:16 at 1125×2000 for scenes; single-colour SVG masks in `public/images/calligraphy/` for calligraphy; name in kebab-case).
2. Point the image's key in `content/images.json` at it, sample its top-sky `base` hex, and update its `alt`.
3. If only one surah should change, give that surah a new image key instead of editing a shared one.

**Change any heading or button text:** find it in `content/copy/en.json`.

**Add a card to Discover:** append one `{ "id", "href", "icon", "image", "title", "meta", "description" }` entry to `cards` in `content/explore.json` using an existing `scene.*` key from `content/images.json` and an icon name from `components/ui/Icon.tsx`, put its id in one row of `categories` (the content check fails if it is in none or in two), and add its route prefix to `nav[explore].children` in `content/site.json`. Keep `meta` under about 28 characters: it is also the menu's one line. `"hidden": true` keeps a card off both the page and the menu until its page is ready.

**Add a They Ask You question:** append one `{ "id", "verses", "topic", "question", "asker", "context", "source", "note" }` entry to `questions` in `content/they-ask.json` (verse keys only, no Quran text) and run `pnpm content:check`.

## Asking Claude to do it

Say what to change, in plain words. For example:

> Update Al-Qalam's story. Line: "…". Behind it: "…" (source: Ibn Kathir).
> Use this painting for Al-Muzzammil: `~/Desktop/muzzammil.webp`.

Claude edits the one JSON file (and copies the image into place), runs `pnpm content:check`, and commits `content(surahs): update Al-Qalam story`. Content-only changes need no other tests.

## What `pnpm content:check` verifies

- every file matches its schema (required fields, no unknown fields)
- every verse key is well formed and the surah exists (ayah ranges are checked against QF's ayah counts once M2's metadata snapshot lands)
- every image key exists in `images.json`, every `src` exists in `public/`, and every image has alt text
- every `chapter`, story part, dua id and feeling slug points at something that exists; the revelation order lists all 114 once
- every nav and footer link in `site.json` has its label in `copy/en.json`
- `today.json`'s periods and greetings are in time order, each greeting's copy key exists, every story-of-the-day surah (and Friday's) has its story, and every feeling chip exists
- all 114 surah files are present: a missing one is a warning now, and an error with `pnpm content:check --complete` (from M3)

`pnpm content:check --report` also prints the writing gap report: how many surahs have a story line and "the story behind it", feelings whose dua isn't in `duas.json`, dua notes without a source, and years in a surah's text that don't fit its Journey chapter.
