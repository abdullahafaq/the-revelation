# Changelog

All notable changes, newest first. Follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [1.2.0] - 2026-12-14 · The film, email updates and a new footer

The last changes for the buildathon, with the film on the home page.

### Added

- **The film on the landing page (D-176).** Four minutes on how the site works, under "What's inside". It plays on the page, and nothing loads from YouTube until you press play.
- **Email updates (D-175).** Leave your email in the footer to hear when the iPhone app is ready or something new opens. Your address goes only to the service that sends the emails, and every update has an unsubscribe link. A short welcome email comes first, with one ayah.

### Changed

- **A new footer (D-175).** Every section in three columns, Read, Discover and About, over the night painting the landing page ends on.
- **Clearer search results.** The home page's title says what the site is, each feeling has a full description, Discover's mentions Recite and Ambient mode, and the sitemap no longer lists Journey by juz, which points to Journey.
- **A new picture when you share a link (D-176).** It shows Journey on a computer and a phone. Surah links keep their own pictures.

### Fixed

- **Recite's toolbar after Keep reciting.** Finish, Customise, the place and the display settings have their labels back.

## [1.1.0] - 2026-12-14 · Discover, Ambient, and a new Recite

Everything since the first full release. Explore became Discover, Ambient has its own page, and Recite was rebuilt with its own place to practise. Reading here now counts on Quran.com, the landing page is quicker, and the surah stories were checked again against their sources.

### Added

- **Every feature on one page (D-174).** `/features`, linked from the footer, lists what the site can do by category, and each row opens the feature.
- **Recite on Discover.** A card under "For study", which also puts it in the Discover menu and the footer.
- **Practise has its own page (D-170).** `/recite/practise` in five tabs. Home picks up where you stopped and lists the verses to go over. Learn, Recite and Test work on any surah, juz or mushaf page. Progress shows what you have recited cleanly, on this device. Watch the surah's story whenever you like, and end on a page that says how each verse went.
- **Pause and Continue while reciting (D-169).** In Practise and the mushaf. Leaving the tab pauses too, with the microphone off, and your place, slips and time are kept.
- **Ambient mode has its own page (D-168).** At `/ambient`, pick any of the 114 surahs and it plays at once, full screen. Carry on where you stopped, start one of three short sets, or search the full list, with each surah's real length. Queue surahs and a small bar at the foot of the page says how long they take. In the player: go straight to an ayah, leave a pause between ayahs, and choose how it goes on, in mushaf or revelation order.
- **Watch a surah's story before you listen (D-168).** A gold star on every surah at `/ambient` opens the story of when, where and why it came down, and its last slide starts the recitation. It opens only when you ask. Ambient's text now has its own size, 50% to 200%, and the cards at the top have their paintings back.
- **A fuller, calmer Ambient player (D-167).** A thin gold line and "67:3 · 3 of 30" show where you are; bookmark an ayah, repeat it or the surah, change the speed, or set sleep for the end of the surah. The small i by the surah's name opens its story and the tafsir while the recitation goes on. Customise adds an Auto scene for the time of day, a clock, brightness and the ayahs around. On phones, swipe for the next or previous ayah and tap to hide the controls.
- **Choose the scene in Ambient mode (D-153).** Display → Scene offers the surah's own painting or any of the mushaf's five (Golden day, Morning, Sunrise, Dusk, Night), remembered on this device.
- **Reading here counts on Quran.com (D-163).** When you're signed in, the ayahs you read and the time you spend are added to your Quran.com calendar and goal.

### Changed

- **Explore is now Discover (D-165).** Three labelled rows, For the heart, For study and For quiet moments, with a matching menu on computers and one soft pill that glides between the links. The address is still `/explore`.
- **Reader controls that are easy to find (D-166).** The small round player now plays and pauses, with its own arrow to open the full player. Settings is a clear gold button, with Word by word and Theme first.
- **Calmer pages behind Discover (D-172).** The buttons in Feelings stay in reach, Across has larger dots to tap and a Chart or List switch, and They Ask You opens one question at a time on phones.
- **Less empty space (D-173).** Discover's pages start right under their words, its rows have a heading and a short line, and the footer sits closer to the page above it.
- **Recite matches the rest of the site (D-170).** A painting that fades into ivory, with the microphone in one place whether it is ready, downloading, listening or paused.
- **The mushaf on phones (D-171).** It has the whole screen, its buttons have names and the page number is easy to read. It and Practise link to each other.
- **A shorter top on the Quran list for phones.** The search bar sits just under the title, the filters are one row that scrolls sideways, and the count shows only when you search or filter, so the first surah is on screen sooner.
- **New iPhone pictures on the landing page (D-156).** They show the planned iOS design, with its own tab bar, instead of the website in a phone frame.
- **A quicker landing page (D-159).** The opening takes 2.5 seconds and plays once per device, the hero says what the site is with a "Begin reading" button, a returning reader's "Open the app" becomes "Continue" at their ayah, the Wrapped card is marked as an example, and the pinned 23 years slideshow is gone (Journey and Story tell it).

### Fixed

- **One focus ring per search box.** The search and number boxes in Practise and Ambient no longer draw a second square box inside the rounded one.
- **Recite's first download (D-169).** It now comes from our own site, several times faster, shows real megabytes, carries on after a bad connection or a change of tab or page, and is shared by every Recite page. Switching tabs no longer leaves a screen that can't listen.
- **Ambient never cuts a word (D-167).** The sleep timer lets the ayah finish as it fades, leaving full screen no longer closes Ambient, and a long ayah shared as a picture shows every line.
- **Profile on phones and calmer error pages.** All four Profile tabs fit on a phone, the chapter line above the name is gone, a crash of the whole site shows a branded page, and error pages have a "Report this problem" link.
- **Removing a bookmark on Quran ID (D-158).** Removing a bookmark now detaches it from Favorites and every folder before deleting it, so removed bookmarks stay gone instead of reappearing.
- **Readable folder buttons and unclipped heatmap tooltips.** The folder Create button now uses dark ink on gold when active and muted ink on chip grey when disabled; the heatmap tooltip flips below the top two rows and stays inside the scroller near the edges.
- **Text contrast on bright paintings (D-158).** Strengthened scoped shades, soft veils and text shadows on surah heroes, Across, Questions, Recite's start screen, Ambient mode, Journey labels and mobile chapter headers, and Story mode labels without altering night scenes.
- **Story mode on phones.** Long Hijrah map slides cap the map height and fade softly at the bottom until the end (phones only, with no edge across the painting), and the Cave Thawr label stays clear of the map frame.
- **Reader and They Ask You polish.** Word meanings stay inside the phone screen on wrapped lines, the phone audio player fits surah names without clipping, verse tool focus rings follow the round buttons, surah Arabic tiles add vertical safety padding, and They Ask You footer links have larger non-overlapping tap areas.
- **Caching and security headers.** Paintings and brand files cache for a day with a week of stale-while-revalidate, and the unsupported `browsing-topics` Permissions-Policy token is removed.
- **Story mode in Madinah is easier to read (D-157).** The shade behind the words in Parts 5 and 6 is now warm and wide instead of a purple-grey oval, and the long Cave Thawr slide fits on one screen.
- **The Quran font in Reading view and the duas (D-154).** They now use the same Uthmanic Hafs font as verse by verse, and surah names at the top of each surah are back in their calligraphic font.
- **The right surah on Today.** "Revise today" named the next surah instead of the one you slipped in, and "Somewhere new" could pick from the wrong Journey chapter and never offered An-Nas.
- **Story accuracy (D-155).** Corrected the occasions of Al-Mumtahanah, Al-Muddaththir and Ad-Duhaa against the hadiths they cite, removed a weak hadith from Al-Hashr, and said plainly that Ar-Ra'd's date is debated. Stories now agree on Banu al-Mustaliq, Umar's conversion and the order of revelation, and ten more name their hadith. Occasions that rest on tafsir or seerah reports now say so.
- **One translation at a time.** Choosing another translation now changes verses with footnotes too; they used to stay in Saheeh International.
- **Last story details.** Ar-Rum explains its place in the order, Al-Mutaffifin is set in Madinah, An-Nasr is dated around 632 as the last surah revealed, and Al-Falaq and Al-'Adiyat no longer repeat their heading.
- **Clearer story slides (D-155).** A shared source is named once, "No single occasion" isn't said twice, quoted ayahs drop the mushaf's page signs (۞ ۩), and the small text is easier to read.
- **One clear next step on Today (D-160).** When you stopped inside today's reading, its button now continues from that ayah and the second Continue card is gone. "Revise today" moved to the top with a "Not today" button, "Somewhere new" moved up under the reading, and a reader with no goal sees "Pick your pace". "Delete this device's data" now clears your Recite practice history and mushaf page and background too.
- **Reflections save to Quran ID again (D-164).** Quran Foundation had started refusing the request that loads a note, so signed-in readers could neither read nor save one. Save now turns gold and says "Saved", and the box no longer says so before anything is saved.
- **The side panel stays out of the way (D-164).** On a computer it is now a card below the menu, so it never covers your profile, and the verses stay near the middle of the page while it is open.

## [1.0.0] - 2026-12-11 · Recite, Across the 23 years, and a site ready to submit

The first full release for the BuildGood × LaunchGood buildathon. The Quran with the story of every surah, read in revelation, mushaf or juz order; on-device Recite to find a verse, practise from memory and follow along in a 604-page mushaf; Across the 23 years and Questions Allah asks you; Quran ID sync with bookmark folders; and a full privacy policy with analytics consent.

### Added

- **A new 404 page (D-151).** "You've wandered off the path": a desert path at dusk, with the ways back and four famous places to begin.
- **"Revealed around the same time" in `SurahEnd` (D-150).** Every surah now ends with a 4-card row of the 2 surahs revealed just before and 2 just after in revelation order, showing each surah's painting thumbnail, name, era, and one-line story.
- **"Somewhere new" on `/today` (D-149).** Added a quiet button that opens an unopened surah favouring your current Journey era, automatically hidden once all 114 surahs have been opened.
- **"Revise today" card on `/today` (D-148).** When on-device Practise slips exist, Today surfaces one quiet card ("{n} ayahs to revise from {surah}") linking directly to Practise; hidden when there are no slips.
- **Share a verse as an image (D-147).** Added "Share as image" to the verse `⋯` menu, previewing a 1080×1350 `<canvas>` card with the surah's painting, QF Arabic, translation, reference, and logo mark, shared via Web Share API or downloaded as PNG.
- **Per-surah link preview images (D-146).** Generated 114 static 1200×630 OpenGraph JPGs (`public/og/surah-<n>.jpg`) pairing each surah's painting with the gold logo mark and surah title, wired through `pageMetadata`.
- **Short links (D-145).** Added 308 redirects for `/2:255`, `/2/255`, surah slugs (`/kahf`, `/al-kahf`, `/mulk`, `/yaseen`…), `/juz/30`, and `/page/602` in `proxy.ts` without shadowing any real route.
- **Ayah-range Looper in the reader player (D-144).** Loop any start–end ayah range 1×, 3×, 5×, or ∞ with live pass status (`Loop 2 of 5 · 18:1–18:4`), full word highlighting, and automatic clear on stop or surah change.
- **Stumbles in the margin (D-143).** Confirmed Practise and mushaf slips are recorded on-device; ayahs slipped 2+ times in 30 days show a faint amber margin dot in the mushaf (with a "Show my slips" toggle) and a "Revise your slips" card on `/recite`.
- **Inline translation footnotes (D-142).** Translation footnote markers now render as focusable superscript buttons that open a glass popover fetching the QF footnote on demand.
- **Compare translations (D-141).** Added "Compare translations" to the verse `⋯` menu, opening the Arabic alongside three stacked English translations (Saheeh International, Abdel Haleem, T. Usmani) in the sheet and desktop study panel.
- **"Questions Allah asks you" (`/questions`, D-140).** A quiet deck of 28 direct questions Allah asks in the Quran, with single-ayah recitation, keyboard/swipe navigation, and a grid view toggle.
- **"Across the 23 years" (`/across`, D-139).** Explore how direct calls ("O mankind", "O you who believe", "O Prophet", "O Children of Israel", "O People of the Book"), ten Quranic themes (sparklines by revelation era), and all 114 surah openings shift from Makkah to Madinah.
- **"Coming soon on iPhone" landing section (D-138).** Added a section after Built with Care featuring pure-CSS iPhone mockups in a −6° / 0° / +6° fan displaying real app screenshots (Today, Al-Kahf, Recite in the mushaf, Journey), with a neutral "Coming soon to the App Store" pill.
- **Explore dropdown menu on desktop (D-137).** Hovering or focusing Explore on desktop opens a categorized glass navigation menu (Quran, Heart, Practise) with full keyboard support, and adds Across the 23 years and Questions Allah asks to Explore.
- **Keyboard shortcuts and `?` help dialog (D-135).** Added `J`/`K` (next/previous ayah), `T` (tafsir), `R` (Recite), and `?` (frosted-glass keyboard shortcuts sheet) to the reader, plus `?` in the mushaf.
- **Per-surah resume chip (D-134).** Each surah remembers the last ayah you read on this device; reopening it without a hash shows a quiet "Continue at {surah}:{ayah}" chip under the hero that hides after use or 8 seconds.
- **Screen wake lock in mushaf (D-133).** The screen stays awake while the mushaf is open and while Recite is listening, releasing automatically when stopped or hidden.
- **Playing ayah in tab title (D-132).** While recitation plays in the reader or ambient mode, the browser tab title shows `▶ {surah} {key} · The Revelation` and restores on pause, stop, or exit.
- **Recite** (`/recite` and `/recite/mushaf`, D-110 to D-119). On-device Quran recitation powered by Tilawa (`@tilawa/core` with `tier: 'auto'` + self-hosted `onnxruntime-web` WASM-only runtime under `/ort/1.30.0/`, `telemetry: false`); audio never leaves the device and no third-party scripts run from tilawa.dev.
  - **Find a verse:** bright daylight painting with ambient soft-focus veil, 120 px gold mic orb with circular download progress ring, Explore-style painted cards, and veiled Moment-style Found screen with the QF verse, gold word highlight, revelation story strip, and crossfaded surah scene.
  - **Practise (hifz):** centred Search-style palette (bottom sheet on phones) with keyboard navigation, Arabic surahs, practice log, from–to steppers, and visibility segmented control. Follow and Practise reuse the reader's own `VerseRow` and `ArabicLine` with word-by-word meanings, a gliding gold word pill, smooth rAF auto-scroll (pausing 4 s on manual scroll), gentle amber underlines on confirmed slips, 4 s stuck hint, skipped-verse pill, and a Moment-style session summary with three stat blocks, tappable Arabic review list, Practise the slips, and Save to Quran ID (when signed in).
  - **Mushaf (`/recite/mushaf`):** 604-page 15-line Madani mushaf book with `page-flip` page curls (±4-page RTL windowing), soft warm paper edge, proportional page stacks, gold silk bookmark ribbon, container-sized 15-line justified Arabic typesetting with RTL `scaleX` overflow fitting, shared-SVG ornamental navy-and-gold double-rule frame with corner star medallions, lattice surah header bands, opening-spread mihrab arch on pages 1–2, navy ayah markers, scalloped page medallions, live recitation auto-turn with 1.7× active-line zoom camera and gliding gold word pill, top-left live status pill, verse-end marker popover, veiled surah-context pill, Hide words mode, end summary strip, and last-page memory.
  - **Entry points:** Recite nav link on desktop (top-bar mic button on phones, keeping the 5-tab bar), "Recite instead" in the ⌘K search palette, a 5th Recite card on `/explore`, and "Practise from here" in the reader's verse `⋯` menu.
  - **Privacy & Sources:** Privacy explains on-device audio processing and one-time model download from tilawa.dev; Sources credits Tilawa (MIT; models CC BY 4.0; Tanzil reference).
- **Welcome** (D-101 to D-104). A first visit's Open the app and Begin reading on the landing page now go through `/welcome`: one full-screen question over the dawn painting, "How would you like to start?", with three starts (cards on desktop, one panel of rows on phones).
  - **Follow the story** opens Al-Alaq and sets your road to revelation order; **Read in mushaf order** opens Al-Fatihah in mushaf order; **Just exploring** opens Explore.
  - Quran Foundation's own Sign in with Quran ID button and Skip for now sit below. Keys 1, 2 and 3 pick a start and S skips.
  - The surah you land on shows a one-time tip about "The story behind it" (and, on desktop, the study panel).
  - Shown once per device: anyone with reading progress or signed in never sees it, and deep links are never interrupted. Deleting this device's data in Profile shows it again.

### Changed

- **Quieter scrollbars (D-152).** Thin and rounded everywhere, soft gold on dark panels like the mushaf's stories pane; the pane's "Read the story" button lost its stray grey ring.
- **Ayah numbers fit their star.** Two- and three-digit numbers set smaller, so ١٠٧ or ٢٨٦ no longer spill out of the end-of-ayah ornament.
- **Housekeeping.** The ONNX runtime is cached for a year (it's version-pinned), small buttons keep a 44 px target on touch screens, `/styleguide` and its subpages stay out of search, and five unused logo files are gone.
- **One report item in the verse menu.** "Report an issue" replaces the two report entries and still sends the verse and translation.
- **Analytics consent (D-128).** Visitors in Europe are asked before Google Analytics loads, and anyone can change their choice with Cookie settings on the Privacy page.
- **Privacy Policy and Terms of Use (D-127).** A full, sectioned privacy policy (device storage, Recite and the microphone, Quran ID, analytics, cookies, your rights) and terms of use replace the short summary.
- **Calm polish motion (D-136).** Popovers and menus now open with a subtle 6 px fade-rise, Explore card images remain still on hover, and interactive cards respect `prefers-reduced-motion`.
- **Report by email (D-129).** "Report an error" links now open an email to `report@quranrevelation.org` pre-filled with the page or verse context, and the verse `⋯` menu adds "Report a text or translation issue" with the active translation name.
- **A story for every surah (D-121). All 114 surahs now have a sourced story of when, where and why they were revealed, drawn from Ibn Ashur's tafsir via Quran.com's Surah Info, with well-known hadith cited where they apply; Story mode adds Abyssinia, the Night Journey, the Aqabah pledges, Badr, Uhud and the Trench, Hudaybiyyah and the farewell pilgrimage. A surah's story now opens from "Watch its story" rather than by itself.
- **Story screens, redesigned (D-120).** A surah's opening story is now three clear steps (when and where, why it came down, what to listen for) instead of five; a timeline of the 23 years shows where the surah falls, replacing the map; and Story mode's text sits on a soft focus over the painting instead of in boxes.
- **Ambient mode, redesigned (D-107).** The painting now softens and darkens gently behind the words instead of sitting under a dark box; Plain mode is true black; the player is one calm capsule, and a new Display button lets you choose the background, how the painting sits behind the words (soft focus, blurred or clear), whether the translation shows, and the text size.
- Moving between pages now feels smoother: the page you leave fades out and the new one rises gently into place, while the nav bar stays still. Less motion is used for anyone who asks for it (D-106).
- Signing in on your profile now uses Quran Foundation's own "Sign in with Quran ID" button (D-106).
- Explore's cards are redesigned in the welcome screen's style: brighter daytime paintings that fill each card and turn to soft dusky glass behind the words, with a short gold line on what's inside (10 feelings, 16 questions…).

### Fixed

- **One recitation player at a time (D-131).** Starting recitation in one tab automatically pauses any other playing tab (including ambient mode) via `BroadcastChannel`.
- **Keep auto-translate off Quran text (D-130).** Added `translate="no"` and `notranslate` to every Quran Arabic and translation surface so browser translation extensions never alter scripture or scholarly translations.
- **Search and sharing (D-126).** Recite and the Recite mushaf are now in the sitemap and llms.txt with clearer titles, descriptions and structured data, and links to the site share a new sunrise image with the logo on a soft halo instead of the night sky.
- **Phones (D-125).** Recite asks for the microphone the moment you tap, so iPhones show the permission prompt instead of "access blocked"; an old saved page whose scripts a deploy removed now reloads itself instead of showing unstyled; the surah page's buttons wrap instead of running off the screen; a long story slide opens at its top; and "Read its story" in the mushaf plays the story in place.
- Pages no longer load unstyled on a phone after a deploy. Browsers were showing a copy saved before the deploy; they now check for the current page on every visit, and a page that still arrives without its styles reloads itself once (D-105).
- Reflections: an ayah with no note of yours no longer shows "note didn't load".
- Explore: the cards fit a 320 px screen instead of scrolling sideways.

### Removed

- The unused copy of the old four-step onboarding (order, goal, reminders, Quran ID).

## [0.7.0] - 2026-12-10 · Ambient mode, Explore and They Ask You

### Added

- **Ambient mode** (D-091 to D-093). An Ambient button in the reader bar turns the surah into a calm full-screen player: the surah's painting breathes slowly behind a frosted reading panel, and each ayah's Arabic and translation fade in time with the recitation.
  - **Controls:** a Painting or Plain background, text size, the reciter (with Al-Husary, Al-Minshawi and Al-Shatri marked "Calm"), and a 15, 30 or 60 minute sleep timer that fades out.
  - **Keeps going:** at the end of a surah it moves on to the next one in your revelation or mushaf order.
  - **On phones:** the screen stays awake, and lock-screen and headphone controls work.
  - **Accessibility:** it's a real modal (`showModal`), so the page behind it is inert. Space, ← and → work, and Esc exits with the recitation still playing.
  - **The audio is never processed:** recitation plays exactly as Quran Foundation serves it.
- **Explore** (D-096). A new `/explore` page of painted cards for Feelings, Duas, Story mode and They Ask You. The nav is now Today · Quran · Journey · Explore, plus Profile, which brings the phone tab bar down to five tabs. New sections become one entry in `content/explore.json`.
- **They Ask You… (يسألونك)** (D-097). The 16 questions people brought to the Prophet ﷺ that an ayah answers with "They ask you…", in revelation order. Each card has who asked, the ayah in your chosen translation with recitation, the context summarised from Ibn Kathir's tafsir as served by Quran Foundation, and a "Read the tafsir" link to the reader's Tafsir sheet on that ayah.
- **Reader deep link** `#tafsir-N`: it opens the Tafsir sheet on that ayah.

### Changed

- Feelings, Duas and Story mode moved under Explore in the nav. Their URLs are unchanged.
- Sources names Ibn Kathir as the source for They Ask You. The sitemap and `llms.txt` list the new pages.

## [0.6.0] - 2026-12-10 · Study panel, Words tab, translations and analytics

### Added

- **Docked study panel on desktop** (D-081). At 1024 px and wider, a verse's Tafsir, Lessons, Reflections and Words open in a panel beside the text instead of a modal. The page keeps scrolling and stays usable, the text column makes room, and tapping another ayah updates the open panel. Focus moves into it without being trapped, and Esc closes it when focus is inside. Phones keep the bottom sheet.
- **Follow along** (D-081). A toggle in the panel, off by default and remembered on your device, moves the panel to the ayah being recited, or to the ayah you've scrolled to. An ayah you pick yourself always wins until the ayah you're on changes.
- **Words tab** (D-082). Every word of the ayah in reading order, with its Arabic, transliteration, meaning and a play button, from Quran Foundation's word-by-word data. Each verse row gains a Words link. With the panel open, tapping a word in the ayah jumps to it.
- **Translation picker** (D-086). Choose Saheeh International (the default), Abdel Haleem, Pickthall, Yusuf Ali, T. Usmani or Hilali & Khan in the reader's Aa panel or Profile → Settings. Other translations load from a new browser-cached `/api/translation/{surah}/{page}` route that never writes KV and refuses any id not on the list. The default keeps its cached path. Translations are never mixed on one page.
- **Visit counts with Google Analytics** (D-080), loaded through Google Tag Manager after the page is interactive. Advertising and personalisation signals are switched off through Consent Mode, and the CSP allows only Google's tag and analytics hosts. Privacy and Terms now says what Google Analytics collects and how to opt out.

### Changed

- Sources and Privacy and Terms name the translation choice.
- Source lines in the reader sheet use a darker tone to meet AA contrast.

### Notes

- Tajweed colours are deferred (D-087): QF's tajweed text doesn't match the QPC Hafs encoding our Quran font uses. The planned route is a tajweed colour font.

## [0.5.0] - 2026-12-10 · New paintings, brand, SEO and polish

### Added

- 22 bespoke V3 paintings (16:9 and 9:16 WebP) mapped across the landing page, Today's four periods, Journey's nine chapters and six juz stretches, Story's six parts, site heroes, and all 114 surahs by chapter (D-070).
- Round 11 brand mark (`public/brand/`), `app/favicon.ico`, `app/icon.svg`, `app/apple-icon.png`, PWA manifest (`app/manifest.ts`) and icons, and Open Graph / Twitter share images (`og-night.jpg`) with alt text (D-072).
- Round 12 star avatar (`AccountBadge`) with eight-pointed star geometry, Fraunces/Noto Naskh initials, and `on-dawn`, `on-ivory`, and `on-night` surface contexts (D-074).
- Profile "Your road" now has a Revelation order / Mushaf switch (D-075), remembered on this device: Mushaf walks surahs 1 to 114 with Journey's five-juz stretch names (`Juz 1–5` … `Juz 26–30`), and "Open Journey →" opens Journey on the same order (`?order=mushaf`).
- SEO (D-076): OpenGraph and Twitter card defaults, per-page canonical URLs and descriptions, `<Surah name> · Surah <n>` titles with revelation place/order/story descriptions, `app/sitemap.ts` (all 114 surahs, both Journey orders, feelings, `/sources` and `/privacy`), `app/robots.ts`, `noindex` on `/profile`, `/search` and `/callback`, and JSON-LD (`WebSite` + `Organization` on `/`, `Article` + `BreadcrumbList` on surah pages, `BreadcrumbList` on feeling and journey pages).
- GEO (D-077): `public/llms.txt` and static `/llms-full.txt` route (`app/llms-full.txt/route.ts`) built from content at build time for all 114 surahs, plus a server-rendered story section with clear When, Where and Why headings on every surah page.
- `/sources` ("How we source stories") and `/privacy` ("Privacy and Terms") static pages (D-078), with the footer link updated to "Privacy and Terms".

### Changed

- The landing hero is now the still `hero-dawn` painting with the الوحي calligraphy (D-071).
- All 13 calligraphy words now use Round 12 single-colour SVGs rendered as CSS masks across every page (D-073).
- Updated the site tagline everywhere to "The Quran, as it unfolded." and replaced the landing scholar-review trust card with "Open to correction" (D-074).
- Smoothed the footer dusk band (`--sunset-app` and `--sunset-landing`) into a taller, multi-stop eased gradient from `--ivory-200` into the footer navy, and strengthened hero scrims over light-sky paintings (D-070, D-074).

### Removed

- Removed the landing hero MP4 videos (`video.hero-intro`, `video.hero-loop`), `VideoStage`, and obsolete prototype scene files (`desert-night`, `makkah-predawn`, `morning-plain`) (D-070, D-071).
- Removed the "Draft · needs scholar review" pills and `DraftLabel` component from the UI, and trimmed " · Built for BuildGood 2026" from the footer credit line (D-074).

### Fixed

- Excluded `.claude/**` from Vitest in `vitest.config.ts` so worktree copies are not scanned by unit tests.

## [0.4.0] - 2026-12-10 · Quran ID, Feelings, Duas, Search and Profile (M5)

### Added

- Sign in with Quran ID (D-043): Sign in on the landing page takes you to Quran ID and then to Today; Sign in on Profile brings you back to Profile. Sign-in lasts up to 30 days. Signing out here ends this site's access to your account; it doesn't sign you out of Quran ID itself. If sign-in doesn't finish, you're told and nothing changes.
- When you're signed in, your bookmarks, Continue and notes are kept in your Quran ID account (D-044), so they follow you across browsers and show up on quran.com. Read surahs and reader settings stay on the device; your reading goal is kept on the device and also saved to Quran ID (see Profile below).
- A one-time sheet offers to bring this device's bookmarks, notes and Continue across to your account. It only adds; nothing in your account is changed or removed. It counts as it goes, and the result shows inside the sheet. If you choose Not now, Profile keeps a "Bring this device's progress across" row. If Quran ID stops answering partway, it stops there instead of trying everything else. It says how much went across and that the rest is still on this device. It sends you to Profile to try again only when that row is there, and otherwise says to try again later.
- Profile (D-055): your road and where you are on it, Surahs read, Juz, Ayahs read and Reflections written, the chapters of the road, the surahs you read each day this week, and your latest reflection. Journal lists your reflections, with a filter by surah. Bookmarks shows each bookmarked ayah, newest first, grouped by surah, and lets you remove one. Settings holds the reciter, text sizes, word by word, the reading theme and your reading goal, links to preview Today in Ramadan and before dawn, and the account row: who you're signed in as, Sign in or Sign out, and the Quran Foundation credit. Each tab has its own link (`/profile#journal`), and `/profile#goal` opens the reading goal.
- Your reading goal (D-056): a surah a day, a juz a week, the whole Quran in 1 to 24 months, or your own pace. Signed in, it is also saved to your Quran ID account. If your Quran ID already has a goal this device didn't set, Profile says so and asks before replacing it, and choosing your own pace asks before removing it. "Change goal" on Today and at the end of a surah opens it.
- Mark a juz as read (D-057), from Ramadan's card on Today or a juz on Journey's juz road; Journey counts it as done, and Profile's Juz counts the same juz Journey shows done: marked read, or every surah in it read. It doesn't mark the juz's surahs as read.
- Your year with the Quran (D-059), on Profile's Overview: every day of the year as a square, a deeper gold the more ayahs you read, with Previous and Next year. Point at a day or move to it with the arrow keys to see what you read; click or press Enter to open it, with the surahs you finished that day as links. Signed in, the days come from your Quran ID reading activity; signed out, from the surahs this device marked read. There are no streaks.
- Delete this device's data (D-058), in Settings: it says how many read surahs, notes and bookmarks this device holds, that juz marked read, your place, your goal and reading settings go too, and asks first. Your Quran ID account is not affected.
- The Profile tab and the landing page's Sign in link show your first initial in a gold badge once you're signed in.
- If your session can't be renewed, you're told you've been signed out and your progress stays on the device.
- Feelings (D-046): "How are you feeling?" opens ten feelings. Each one is answered only from the Quran: three ayahs, each with the story of when it came down, then a prophet's dua, one card at a time, with recitation. Use Next, the arrow keys or a swipe. "Write about this ayah" opens your note on that ayah in the reader, and "Read the whole surah" opens the surah. Draft stories are labelled as drafts.
- A link to `/quran/<surah>#note-<ayah>` opens the reader with your note on that ayah in view.
- Duas (D-047): duas from the Quran, set out on a timeline of the prophets and those who stood with them, or by need, with chips that jump to each need. Open one to read it with the story of when it was said, listen to it, read it in its surah, or Save it (a bookmark on its first ayah, kept in your Quran ID account when you're signed in). "Next dua" follows the list you came from. A dua has its own link, `/duas#<id>`.
- Every feeling's dua now links to the same dua on Duas. Three duas are new: Musa's after the golden calf (7:151), Ya'qub's in his grief (12:86) and al-Fatihah's "Guide us" (1:6). Ya'qub joins the prophets' timeline.
- Search (D-065): press ⌘K, Ctrl+K, `/` or tap the nav's search button to open the command palette (full-height sheet on phones). Finds surah names (English, transliterated with small typos, Arabic), verse keys (`2:255`, `Al-Baqarah 255`, `baqarah 255`), juz, story chapters and pages instantly, plus words in the Quran translation under "In the Quran" with full wrapped text, loading skeletons and a quiet retry on failure. `/search` works as a plain no-JS fallback page.

### Fixed

- The reader keeps a bookmark you tap while your account is still loading: it is saved on this device, then sent to your Quran ID account once it has loaded, instead of flipping back.
- A note that fails to save, or is too short (Quran ID needs at least 6 characters), now says so inside the sheet.
- The note editor waits for the verse's saved note before it lets you save, so it can't write over a note in your account that it hasn't shown you yet. If the note can't be loaded, it says so and offers Try again, and the box looks read-only until it loads. Your cursor stays in the box when your account finishes loading.
- Profile's account card keeps its height while it loads, signed in or out, so nothing jumps on a phone. It remembers on this device only whether you were last signed in.
- Profile's "Bring this device's progress across" row reads your account when you open Profile, even if an earlier check on the same visit skipped it.

## [0.3.1] - 2026-12-10 · Journey polish

### Fixed

- Journey on desktop: picking a chapter from the panel shows that chapter's header and painting, and stays on it until you move the road. On wide screens a short chapter (The first words, The Hijrah) could show the next chapter's header, because the middle of the screen was already past it. At the road's start the first chapter is named, and at its end the last.
- Journey on phones: the road no longer starts with a flat cut under the chapter chip. It fades in below the chip at a small 610 signpost, and at the end it fades out softly just past the أكملت · 632 signpost instead of narrowing to a point.
- Journey runs straight into the footer: the painting fades into the footer's navy, with no white strip or sunset band between them, on desktop and phones.
- Phones (under 744 px): the top bar shows the site's name, centred between the logo and search. A long name ends in an ellipsis rather than running under them.

## [0.3.0] - 2026-12-10 · Journey and Story (M4)

### Added

- Journey at `/journey`, ported from the Journey board (M4, D-041):
  - on desktop, the sideways road through the nine chapters of the revelation, 610–632, each under its own painting: wheel, drag with momentum, keyboard (←/→, Home, End) and the overview strip below to move along it; a signpost at each chapter's start; the light running up to your next surah, marked Up next
  - the chapter header (calligraphy, the chapter's years and surah count, its line, how many you've read, Continue) and the chapter panel at the left, a rail under 1200 px that opens on hover or focus
  - each stop's card on click, Enter or Space: the surah's meaning, ayahs, reading time, place in the revelation and story line, with Read and, where the surah has one, Its story; hover only previews, Escape closes it
  - on phones, the road runs down the page with each chapter's header beside it, a chapter chip under the nav that opens the chapters in a sheet, and the card at the bottom
  - the juz road (Revelation | Mushaf, kept in the URL as `?order=mushaf`): the 30 juz in six stretches, each juz with its traditional name in QF's words and its verse range; in Ramadan (or with `?preview=ramadan`) tonight's juz is marked Tonight
  - read ticks, Up next and the counts come from your progress in the browser; the page itself is cached as one entry, and a full load fetches at most two paintings
- `content/journey/stretches.json`: the juz road's six stretches, checked by `content:check`.
- Story at `/story`, ported from the Story board (M4, D-042): the six parts of the revelation, full screen, with no nav, tab bar or footer:
  - each part opens on its painting and title, then steps through its moments with Back and Next (or ←/→); the timeline marks the part's year, and where you are is kept in the URL (`?part=&step=`)
  - the key ayah of a part is quoted from Quran Foundation with a play button for the recitation, which streams and seeks (the long surahs aren't downloaded whole); word timings pick out just the clause when one is shown
  - part 4 is the Hijrah on a drawn map, one route stage per step; on narrow screens the map sits above the panel
  - part 6 ends on the أكملت calligraphy in navy, with the clause of Al-Ma'idah 5:3 beneath it (Arabic words 40–50, English sentence 3 of 5, both from Quran Foundation) and Walk the Journey; if the clause can't be matched it shows the whole verse with the clause in gold
  - Close and Escape go back to where you came from, or to `/journey` if you arrived on the page directly
- Journey's "Watch the story" on each chapter of the revelation road, on desktop and phones, opens `/story` at that chapter's part (D-041, D-042).
- `content/story/stage.json`: each part's painting framing and the year on the timeline, checked by `content:check`.

### Changed

- `pnpm warm` also visits `/journey` (D-039, D-041) and `/story` (D-039, D-042).
- Journey's chapter years: chapter 7 (The Hijrah) is now 622–624 and chapter 8 (Building Madinah) 624–630, the owner's dating of Al-Anfal; no surah changed chapter.
- PRs are merged with a merge commit, not squashed (`CLAUDE.md`).

## [0.2.0] - 2026-12-09 · Read: the surah reader, the Quran index and Today (M3)

### Added

- The surah reader at `/quran/[surah]`, ported from the Surah board:
  - the painted intro with the surah's name, facts and one-line story, "The story behind it" (on the 19 surahs with sourced paragraphs) and Surah info
  - The Moment on the first visit to a surah that has one: when and where, what was happening, why it was revealed, what to listen for
  - verse rows in QF's Uthmanic Hafs with play, bookmark, copy, share and a note; word hover with its meaning, word audio on click, and word by word under each word
  - the recitation player, hidden until play: every QF chapter reciter (Yasser ad-Dussary by default), the word under the playhead glowing (the verse when a reciter has no word timings), speed, repeat verse, and a mini player while scrolling
  - Reading mode (a mushaf-style page, or the translation alone), Aa settings (Arabic and translation size, reciter, word by word) and the Ivory | Night theme
  - the end of the surah: the road with its neighbours in revelation order, Keep reading, and the goal card once a goal exists
  - keyboard: space, ←/→ and B
  - long surahs: the first 50 ayahs server-rendered, the rest loaded as you scroll through `/api/verses` (browser-cached, never in KV)
- The reader's side sheet on any verse: Tafsir (Ibn Kathir as plain text, Arabic lines set right to left), Lessons and Reflections from QuranReflect (reviewed posts only, each linking to the original), your own note above the community's, previous / next verse, and a quiet error with Try again when Quran Foundation doesn't answer (D-035). Open it from the Tafsirs · Lessons · Reflections chips under each verse, "Go to Tafsir" in the ⋯ menu, or "Tafsir of the surah" and "Reflections" at the end of the surah.
- The Quran index at `/quran`, ported from the QuranIndex board: all 114 surahs in mushaf order, by juz, or in revelation order on a gold rail of the nine Journey chapters with the Hijrah banner where the Madinan surahs begin. Search by name, number, meaning or Arabic name; Makkan / Madani, Short / Long and Read / Not read filters; read ticks, Story tags and the in-progress bar from your progress; the juz you're on marked Continue, and in Ramadan (from the Hijri date, or `?ramadan=preview`) tonight's juz marked Tonight. Each juz shows its traditional name, the words fetched from Quran Foundation, never typed (D-036). The order you pick stays in the URL.
- Today at `/today`, ported from the Today board: the hero's painting and greeting follow the time of day (before dawn, day, evening, night) with the Gregorian and Hijri date; today's reading from your goal (a surah a day when there is none) with Read its story and Start reading; Continue with the ayah you stopped at, quoted from Quran Foundation; the Journey card's little road (the 30 nights in Ramadan); the season card (Ramadan's night and tonight's juz, Al-Kahf on Fridays, the countdown to Ramadan); the story of the day; your latest note; and the feeling chips. `?preview=ramadan|friday|countdown|normal` and `?preview=predawn|day|evening|night` show any state for the demo (D-037).
- The reader opens its story sheet at `#story` (Today's story links), without the first-visit Moment on top.
- The reader opens at `#ayah-N` even past the first page of verses (a juz card links to `/quran/2#ayah-142`).
- `lib/progress`: one interface for bookmarks, the last reading session, notes, read surahs, goal, prefs and seen Moments, stored in `localStorage` for now (Quran ID in M5).
- QF's Uthmanic Hafs font, self-hosted, with the credit "Quran fonts provided by Quran Foundation" in the footer and README.

### Changed

- The default reciter is Mishary al-Afasy (his timings fit 113 of 114 surahs). A recitation whose QF timings don't fit its audio file plays with no highlight (D-033), and Abdullah Ali Jabir is hidden (`quran.hiddenReciters`).
- No surah page is pre-rendered at build; `pnpm warm` renders all 114 after a deploy (D-034). `prerenderSurahs` is gone from `content/site.json`.
- Made-up reader URLs (`/quran/115`, `/api/verses/2/7`) get the 404 page from `proxy.ts` before rendering, so they are never cached.
- Verse words come from QF's `text_qpc_hafs` (the field the Hafs font is made for); the verse-end marker is no longer part of a verse's words or text.
- `pnpm warm` also visits `/quran` and `/today`. It no longer visits the API routes, because none of them is in KV (D-039).
- `/quran` and `/today` render on their first request through hidden routes under `/cached` (a 404 when asked for directly, D-037), so the build still makes no Quran Foundation call (D-036). `lib/quran/meta.json` now holds each juz's surah ranges.

### Fixed

- On a full load, Today's hero shows the right painting and greeting from the first frame, and a saved Night theme no longer flashes Ivory on a surah page: the pre-paint scripts are now one inline `<script>` in `<head>`, run before the first paint (D-037, D-032).
- QF-backed pages no longer fail at random on Workers after a burst of requests: the QF token is no longer shared between requests as a pending promise, which Workers can't settle across requests (D-038).
- Later verse pages and recitations no longer fail on some Workers: `/api/verses` is no longer cached in KV (a failed render had been cached as an empty 405), the app is built with webpack instead of Turbopack, and the reader, player and Continue line retry a failed request once (D-039).
- The site runs on Cloudflare Workers Paid: fresh renders take 30–230 ms of CPU, past the free plan's 10 ms limit, which stopped requests and left some Workers failing every request (D-040).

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
