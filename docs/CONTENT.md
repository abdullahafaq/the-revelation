# Editing content

Everything a reader sees that isn't Quran text lives in `content/` as JSON, or in `public/images/` as image files. To change a story, a picture, a dua's note or a line of page copy, you edit **one file**. You never touch a component, and no test breaks: content is checked only by `pnpm content:check`, which runs in about a second.

## Where things live

| What                                        | File                                                    | Shape (validated by `lib/content/schemas.ts`)                                          |
| ------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| A surah's story, painting and chapter       | `content/surahs/068.json` (one file per surah, 001–114) | `{ "number", "status", "line", "behind": [{ "text", "source" }], "image", "chapter" }` |
| Journey chapters (9)                        | `content/journey/chapters.json`                         | id, title, Arabic title image, years, painting, one-line description                   |
| Story mode (6 parts)                        | `content/story/parts.json`                              | part, title image, steps with sources, key ayah key                                    |
| Feelings                                    | `content/feelings/<slug>.json`                          | the Arabic word, three ayah keys with their occasion and source, one dua key           |
| Duas                                        | `content/duas.json`                                     | ayah key, who said it, when, need tags                                                 |
| Every image                                 | `content/images.json`                                   | key → `{ "src", "alt", "focal" }`                                                      |
| Page copy (headings, buttons, empty states) | `content/copy/en.json`                                  | keyed by page, then element                                                            |
| Site details (name, links, credits)         | `content/site.json`                                     |                                                                                        |
| Revelation order                            | `content/revelation-order.json`                         | the Tanzil order. Edit only with a source.                                             |

**Quran text is never in these files.** Content refers to verses by key (`"68:4"`, or `"68:1-7"` for a range), and the app fetches the Arabic, the translation and the audio from the Quran Foundation.

## The status flag

Every story, feeling and dua note has `"status": "draft" | "reviewed"`. A `draft` shows the "Draft · needs scholar review" label. Only the owner changes it to `reviewed`.

## Common changes

**Change a surah's story:** edit `line` (the one sentence on cards) and/or `behind` (the paragraphs in "The story behind it") in `content/surahs/NNN.json`. Each paragraph carries its own `source`, e.g. `"Ibn Hisham, Sirah"` or `"Sahih al-Bukhari 4953"`.

**Swap a picture:**

1. Put the new file in `public/images/<group>/` (WebP, 16:9 at 2400px wide plus 9:16 at 1200px wide for heroes; name it in kebab-case).
2. Point the image's key in `content/images.json` at it and update its `alt`.
3. If only one surah should change, give that surah a new image key instead of editing a shared one.

**Change any heading or button text:** find it in `content/copy/en.json`.

## Asking Claude to do it

Say what to change, in plain words. For example:

> Update Al-Qalam's story. Line: "…". Behind it: "…" (source: Ibn Kathir).
> Use this painting for Al-Muzzammil: `~/Desktop/muzzammil.webp`.

Claude edits the one JSON file (and copies the image into place), runs `pnpm content:check`, and commits `content(surahs): update Al-Qalam story`. Content-only changes need no other tests.

## What `pnpm content:check` verifies

- every file matches its schema (required fields, no unknown fields)
- every verse key is real (the surah exists and the ayah is within its count)
- every image key exists in `images.json`, every `src` exists on disk, and every image has alt text
- all 114 surah files are present and every `chapter` id exists
