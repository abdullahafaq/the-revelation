# Design system

The design was finished and locked in Claude Design on 8 Dec 2026. **`design/reference/*.dc.html` is the visual spec.** Port each board's markup, spacing and values exactly; don't redesign. This file holds the rules that apply everywhere and the token names components must use.

## 1. The rules (never break)

- **Gold accents only.** No red anywhere (not even for errors: use navy text with a gold rule). No blue or green.
- **No moons, ghost watermarks, grid patterns or hard edges** between sections. Painted heroes fade into ivory.
- **One card system:** ivory cards. **One primary action per area:** the ivory pill. Everything else is a glass pill or a teal text link.
- **App pages:** a painted hero at the top fading into ivory, and the sunset gradient footer (ivory → amber → navy) over the night painting, dim (D-175). The full painted الوحي footer is on the landing page only.
- **Panels and switches on paintings:** frosted navy glass (navy at 72%, `blur(24px) saturate(150%)` as in the boards' `rvGlass`, a 1px highlight on the top edge).
- **Navigation lists use the sans**, never the display serif (the serif at small sizes looks generated).
- **Never truncate Quran text** (Arabic or translation). Clamp other long text with a soft fade, never "…".
- **No people or prophets depicted.** Calligraphy is rendered single words in Thuluth (PNG), never typed in a calligraphic font. The one exception: surah-name labels and the logo's اقرأ are set in Aref Ruqaa, as in the boards (§8).

## 2. Tokens (`styles/tokens.css`)

Values were copied from the boards in M1 (Main's stylesheet and `RV_THEMES.light` first, then Footer, Landing, Surah); where boards disagreed, the most-used value won. Components use only these variables, never raw values. `/styleguide` shows every one.

| Group    | Tokens                                                                                                                                                                                                                                                                   |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Colour   | `--navy-900 … --navy-500`, `--ivory-50 … --ivory-300`, `--gold-300 … --gold-700`, `--gold-soft`, `--teal-500`, `--teal-on-dark`, `--amber-400`, `--ink`, `--ink-2`, `--ink-muted`, `--hairline`, `--on-dark*`, `--on-art`, `--pill-*`, `--glass-pill-*`                  |
| Heatmap  | `--heat-0 … --heat-4` (none + four golds)                                                                                                                                                                                                                                |
| Type     | `--font-display` (Fraunces), `--font-sans` (Inter), `--font-arabic` (Noto Naskh), `--font-surah-name` (Aref Ruqaa), `--font-quran` (Naskh until QF Uthmani Hafs in M3), sizes `--text-2xs … --text-5xl`, `--text-display`, `--text-quran`, `--leading-*`, `--tracking-*` |
| Space    | `--space-1 … --space-12` (4, 8 … 32, 40, 48, 64, 96) plus half-steps `--space-0-5 … --space-5-5` (the boards use 2px steps often)                                                                                                                                        |
| Shape    | `--radius-xs` (6), `--radius-sm` (12), `--radius-md` (24), `--radius-lg` (28), `--radius-nav` (32), `--radius-pill`                                                                                                                                                      |
| Depth    | `--shadow-card`, `--shadow-card-hover`, `--shadow-sm`, `--shadow-float`, `--shadow-pill`, `--glass-navy`, `--glass-ivory`, `--glass-nav`, `--blur-glass`, `--blur-nav`, `--blur-pill`                                                                                    |
| Gradient | `--sunset-app`, `--sunset-landing`, `--hero-scrim`, `--divider-gold`                                                                                                                                                                                                     |
| Motion   | `--ease-out`, `--ease-spring`, `--ease-in-out`, `--ease-overshoot`, `--dur-instant` (120ms), `--dur-fast` (160ms, press), `--dur-base` (200ms), `--dur-medium` (320ms), `--dur-slow` (420ms), `--dur-enter` (700ms), `--dur-shimmer` (1.6s)                              |
| Reader   | `--reader-*` (Surah board `SU_THEME`): page, ink, Arabic, translation, hairlines, cards, segmented controls, player, word glow, ayah mark, road; Night overrides them under `:root[data-reader-theme='night']`; `--reader-ar-size` and `--reader-tr-size` follow Aa      |
| Layout   | `--content-max` (1200px), `--reading-max` (680px), `--gutter` (48/20), `--nav-h` (64, 54 scrolled), `--nav-reserve`, `--tabbar-h`, `--reader-bar-h` (56px), `--dusk-h`, `--tap` (44px)                                                                                   |

The focus ring is gold (`--focus-ring`); the boards' blue focus colour is not ported.

## 3. Components (`components/ui/`)

Button (ivory pill / glass pill / text link; sm · md), IconButton (44px target), Icon, Card, GlassPanel, SegmentedControl, Chip, Sheet (side on desktop, bottom on mobile, dim backdrop, focus trap), Popover, Tooltip, Toast, Skeleton, ProgressRing, ProgressBar, CalligraphyTitle, VerseKey ornament, Divider, DraftLabel, EmptyState, ErrorState. The shell (`components/layout/`): Logo, Nav, Footer, PaintedHero, PageSkeleton, PageError.

Each has one job, a typed props interface, a `.module.css`, and every state: hover, pressed, focus-visible, disabled, loading.

## 4. Motion

- Motion only explains change (where something came from, what's playing, what finished). Never decorative loops on reading surfaces.
- Press feedback on pointer-down (`scale(0.97)`, `--dur-fast`). Hovers stay subtle: colour, opacity, at most a 2px lift.
- Sheets and panels: springs with no bounce (bounce 0, about 0.35s). Bounce only after a flick.
- Enter and exit along the same path; popovers grow from their trigger.
- Page content fades and rises 8px, staggered by 40ms, once.
- Signature moments (allowed to be rich): the landing opening, the gold light flowing along the Journey road, the end-of-surah completion.

### 4.1 Micro-interactions (built into `components/ui`, so every page gets them)

| Element                       | Detail                                                                                                                                                                                                                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Buttons                       | Press: `scale(0.97)` on pointer-down, `--dur-fast`. Hover: a slight brighten and a 1px lift on pills. A gold focus ring. **Loading:** the label stays and three soft dots replace the icon, so the width never jumps; the button is disabled while busy. Success: a brief check, then back. |
| Icon toggles (bookmark, play) | Bookmark fills gold with a tiny spring pop; play morphs to pause; both optimistic, rolling back quietly on failure                                                                                                                                                                          |
| Links                         | The teal underline grows from the left on hover                                                                                                                                                                                                                                             |
| Cards                         | Hover: shadow deepens and the card rises 2px (pointer devices only); press: `scale(0.99)`                                                                                                                                                                                                   |
| Skeletons                     | Shaped like the real content, an ivory shimmer sweeping every 1.6s, cross-fading to content (no jump)                                                                                                                                                                                       |
| Tooltips and popovers         | Open after 300ms on hover, instantly on focus; grow from the trigger; close on Escape                                                                                                                                                                                                       |
| Sheets                        | Spring in from their edge with a dim backdrop; drag down to close on mobile, with velocity                                                                                                                                                                                                  |
| Toasts                        | Bottom centre, calm ivory, auto-hide after 4s, with an Undo where it applies                                                                                                                                                                                                                |
| Segmented controls            | The selected pill slides between options (a shared layout animation)                                                                                                                                                                                                                        |
| Progress                      | Rings and bars fill once on first view; the Journey light flows to the current stop                                                                                                                                                                                                         |
| Audio                         | The playing verse gets a warm wash; the current word glows; the player bar rises in on first play                                                                                                                                                                                           |
| Copy and share                | The icon swaps to a check for 1.5s and a toast confirms                                                                                                                                                                                                                                     |

**Everywhere:** `prefers-reduced-motion` means no movement, short cross-fades only. `prefers-reduced-transparency`: glass becomes solid.

## 5. Loading, empty and error states

- **Skeletons, not spinners.** Every route has a `loading.tsx` shaped like its content (verse rows, cards, the road). A soft ivory shimmer, static under reduced motion.
- Show a skeleton only after 150ms, so fast loads never flash.
- Optimistic UI for bookmarks, notes and goals; roll back with a quiet toast on failure.
- Empty states say what to do next, with one action. Errors say what happened in plain words and offer "Try again".

## 6. UX and UI laws we apply (checked in review)

| Law                 | How it shows up here                                                                     |
| ------------------- | ---------------------------------------------------------------------------------------- |
| Jakob's law         | The reader copies quran.com's system: same controls in the same places                   |
| Hick's law          | One primary action per area; advanced options one level deeper (Aa, ⋯)                   |
| Fitts's law         | 44×44px minimum targets; the player and the sheet controls sit at the edges              |
| Doherty threshold   | Feedback within 100ms; skeletons for anything slower than 150ms; prefetch the next surah |
| Miller / chunking   | 114 surahs grouped into 9 chapters; long surahs paged by mushaf page                     |
| Von Restorff        | Gold is reserved for the one thing that matters on screen                                |
| Peak–end rule       | The end-of-surah moment and Wrapped are designed peaks; no guilt anywhere                |
| Aesthetic–usability | Paintings and calligraphy earn patience, but text contrast never drops below AA          |
| Tesler's law        | We hold the complexity (order maths, tafsir parsing), the reader never does              |
| Goal-gradient       | "Stop 24 of 114" and chapter bars show progress without points or streaks                |

## 7. Accessibility (WCAG 2.2 AA)

- Contrast 4.5:1 for text (3:1 for large text and UI), including text on paintings (use a scrim).
- Every control is keyboard reachable, with a visible gold focus ring (`:focus-visible`).
- Arabic nodes have `lang="ar" dir="rtl"`; verse numbers are read out as "verse 4".
- Audio and video never autoplay with sound; the landing video is muted with a pause control.
- Sheets trap focus and return it on close; Escape closes them.
- Images have alt text from `content/images.json`; decorative ones have `alt=""`.
- axe reports 0 violations on every page (Playwright).

## 8. Typography

- **Fraunces** (display serif, optical sizes) for titles and the translation; **Inter** for UI, navigation and metadata; **UthmanicHafs1Ver18** (Quran Foundation's font, paired with the `text_qpc_hafs` field) for Quran Arabic (about 34px, line-height 2.0; the prototype used Amiri Quran as a stand-in); Noto Naskh Arabic for other Arabic UI text. **Aref Ruqaa** (400 and 700) sets the Arabic surah names and the logo's اقرأ (checked in M1: the boards use it on the reader hero, Quran index, Today, Journey and the logo). QF's surah-names font was compared in the reader hero and not shipped (D-030). Reem Kufi was loaded by the prototype but never used, so it isn't shipped. The Google Fonts (OFL) and QF's Uthmanic Hafs (`app/fonts/`, credited in the footer and README, D-029) are self-hosted through `next/font`; the Arabic faces aren't preloaded.
- Negative tracking on large display text, about 0 on body, slightly positive on small caps.
- Fonts are self-hosted and preloaded only where used. Licensed fonts that can't be redistributed are never committed.
