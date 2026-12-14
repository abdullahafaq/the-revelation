import { SURAH_COUNT, verseKeyProblem } from '../quran/verse-key.ts';
import type {
  Chapter,
  DuasFile,
  ExploreContent,
  Feeling,
  ImageEntry,
  JuzName,
  Landing,
  MediaEntry,
  SearchContent,
  Site,
  StageEntry,
  StoryPart,
  Stretch,
  SurahStory,
  TheyAskFile,
  TodayContent,
} from './schemas.ts';

/** Everything in content/, already parsed by its schema. */
export interface ContentBundle {
  site: Site;
  /** copy/en.json: page → element → text. */
  copy: Record<string, Record<string, string>>;
  images: Record<string, ImageEntry>;
  media: Record<string, MediaEntry>;
  landing: Landing;
  revelationOrder: number[];
  juzNames: JuzName[];
  surahs: Map<number, SurahStory>;
  chapters: Chapter[];
  stretches: Stretch[];
  storyParts: StoryPart[];
  stage: StageEntry[];
  feelingsIndex: string[];
  feelings: Map<string, Feeling>;
  duas: DuasFile;
  today: TodayContent;
  search: SearchContent;
  explore: ExploreContent;
  theyAsk: TheyAskFile;
}

export interface CheckOptions {
  /** From M3 every surah file must exist; before that a missing one is only a warning. */
  complete: boolean;
  /** Whether a public path like /images/x.webp exists on disk. */
  publicFileExists: (src: string) => boolean;
  /** Surah → ayah count from the QF metadata snapshot (lib/quran/meta.json). */
  ayahCounts?: ReadonlyMap<number, number>;
  /** Surah numbers in QF's order of revelation, to compare with ours. */
  qfRevelationOrder?: readonly number[];
  /** Juz → the surahs it touches, from the QF metadata snapshot. */
  juzSurahs?: ReadonlyMap<number, readonly number[]>;
}

export interface Problem {
  level: 'error' | 'warning';
  file: string;
  message: string;
}

export function surahFileName(n: number): string {
  return `surahs/${String(n).padStart(3, '0')}.json`;
}

function duplicates<T>(values: readonly T[]): T[] {
  const seen = new Set<T>();
  const repeated = new Set<T>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}

const JUZ_COUNT = 30;

/** The juz road's stretches: each one's own ids and painting, and all of them tiling juz 1–30 in order. */
function checkStretches(
  content: ContentBundle,
  options: CheckOptions,
  error: (file: string, message: string) => void,
  image: (file: string, key: string) => void,
) {
  const file = 'journey/stretches.json';
  for (const id of duplicates(content.stretches.map((s) => s.id)))
    error(file, `stretch ${id} is listed twice`);
  const covered: number[] = [];
  for (const stretch of content.stretches) {
    image(file, stretch.scene);
    if (stretch.j0 > stretch.j1) error(file, `stretch ${stretch.id}: "j0" must not be after "j1"`);
    if (stretch.fromSurah > stretch.toSurah)
      error(file, `stretch ${stretch.id}: "fromSurah" must not be after "toSurah"`);
    // Its subtitle names the surah it opens in and the one it closes in.
    const ends = [
      [stretch.fromSurah, stretch.j0, 'starts'],
      [stretch.toSurah, stretch.j1, 'ends'],
    ] as const;
    for (const [surah, juz, where] of ends) {
      const touched = options.juzSurahs?.get(juz);
      if (touched && !touched.includes(surah))
        error(file, `stretch ${stretch.id}: surah ${surah} is not in juz ${juz}, where it ${where}`);
    }
    for (let j = stretch.j0; j <= stretch.j1; j++) covered.push(j);
  }
  // Walking the run in order, the first juz out of place is either one seen again or one skipped.
  const at = Array.from({ length: Math.max(JUZ_COUNT, covered.length) }, (_, i) => i).find(
    (i) => covered[i] !== i + 1,
  );
  if (at === undefined) return;
  const seen = covered[at];
  const problem = seen !== undefined && seen <= at ? `juz ${seen} is repeated` : `juz ${at + 1} is missing`;
  error(file, `stretches must cover juz 1 to ${JUZ_COUNT} once, in order: ${problem}`);
}

/** The staging file frames each story part once: one entry per part, none for a part that isn't there. */
function checkStage(content: ContentBundle, error: (file: string, message: string) => void) {
  const file = 'story/stage.json';
  const parts = new Set(content.storyParts.map((p) => p.part));
  for (const id of duplicates(content.stage.map((s) => s.part))) error(file, `part ${id} is staged twice`);
  const staged = new Set(content.stage.map((s) => s.part));
  for (const id of parts) if (!staged.has(id)) error(file, `part ${id} has no entry`);
  for (const id of staged) if (!parts.has(id)) error(file, `part ${id} is not in story/parts.json`);
}

/** Checks everything a schema can't see: links between files, files on disk, verse ranges. */
export function checkReferences(content: ContentBundle, options: CheckOptions): Problem[] {
  const problems: Problem[] = [];
  const error = (file: string, message: string) => problems.push({ level: 'error', file, message });
  const warn = (file: string, message: string) => problems.push({ level: 'warning', file, message });

  const verse = (file: string, key: string) => {
    const problem = verseKeyProblem(key, options.ayahCounts);
    if (problem) error(file, problem);
  };
  const image = (file: string, key: string) => {
    if (!(key in content.images)) error(file, `image "${key}" is not in images.json`);
  };

  verse('site.json', content.site.welcomeAyah);

  // A missing label would throw while rendering the layout, taking down every page.
  for (const item of content.site.nav) {
    if (!content.copy.nav?.[item.id])
      error('site.json', `nav "${item.id}" needs a label at nav.${item.id} in copy/en.json`);
  }
  for (const group of content.site.footerGroups) {
    for (const { id } of [group, ...group.links]) {
      if (!content.copy.footer?.[id]) {
        error('site.json', `footer "${id}" needs a label at footer.${id} in copy/en.json`);
      }
    }
  }

  for (const [key, entry] of Object.entries(content.images)) {
    for (const src of [entry.src, entry.portrait, entry.card]) {
      if (src !== undefined && !options.publicFileExists(src)) {
        error('images.json', `"${key}" points at ${src}, which isn't in public/`);
      }
    }
  }

  const order = content.revelationOrder;
  const missingFromOrder = Array.from({ length: SURAH_COUNT }, (_, i) => i + 1).filter(
    (n) => !order.includes(n),
  );
  if (missingFromOrder.length > 0 || duplicates(order).length > 0) {
    error(
      'revelation-order.json',
      `must list every surah once (missing: ${missingFromOrder.join(', ') || 'none'}; repeated: ${duplicates(order).join(', ') || 'none'})`,
    );
  }

  // Ours is the editorial order; a difference from QF's is worth a look, not an error.
  const qfOrder = options.qfRevelationOrder;
  if (qfOrder) {
    const moved = order.filter((n, i) => qfOrder[i] !== n);
    if (moved.length > 0) {
      warn(
        'revelation-order.json',
        `${moved.length} surahs are placed differently from QF's revelation_order: ${moved.join(', ')}`,
      );
    }
  }

  for (const name of content.juzNames) verse('juz.json', name.nameFrom);

  const chapterIds = new Set(content.chapters.map((c) => c.id));
  for (const id of duplicates(content.chapters.map((c) => c.id)))
    error('journey/chapters.json', `chapter ${id} is listed twice`);
  const partIds = new Set(content.storyParts.map((p) => p.part));
  for (const id of duplicates(content.storyParts.map((p) => p.part)))
    error('story/parts.json', `part ${id} is listed twice`);

  for (let n = 1; n <= SURAH_COUNT; n++) {
    const file = surahFileName(n);
    const surah = content.surahs.get(n);
    if (!surah) {
      (options.complete ? error : warn)(file, 'missing');
      continue;
    }
    if (surah.number !== n) error(file, `"number" is ${surah.number}, but the file is for surah ${n}`);
    if (!chapterIds.has(surah.chapter))
      error(file, `chapter ${surah.chapter} is not in journey/chapters.json`);
    image(file, surah.image);
    for (const paragraph of surah.behind) if (paragraph.verses) verse(file, paragraph.verses);
    if (surah.moment) verse(file, surah.moment.highlight);
  }

  // The Quran index groups revelation order by chapter (D-036): each chapter must be one run.
  const runs: number[] = [];
  for (const n of content.revelationOrder) {
    const chapter = content.surahs.get(n)?.chapter;
    if (chapter !== undefined && runs.at(-1) !== chapter) runs.push(chapter);
  }
  for (const id of duplicates(runs))
    error('journey/chapters.json', `chapter ${id}'s surahs are not together in revelation order`);

  const chaptersInUse = new Set([...content.surahs.values()].map((s) => s.chapter));
  for (const chapter of content.chapters) {
    const file = 'journey/chapters.json';
    image(file, chapter.calligraphy);
    image(file, chapter.scene);
    if (!partIds.has(chapter.storyPart))
      error(file, `chapter ${chapter.id}: story part ${chapter.storyPart} doesn't exist`);
    if (chapter.start >= chapter.end) error(file, `chapter ${chapter.id}: "start" must be before "end"`);
    if (!chaptersInUse.has(chapter.id)) warn(file, `chapter ${chapter.id} has no surahs`);
  }

  checkStretches(content, options, error, image);

  for (const part of content.storyParts) {
    const file = 'story/parts.json';
    image(file, part.calligraphy);
    image(file, part.scene);
    verse(file, part.keyAyah);
    for (const step of part.steps) if (step.verses) verse(file, step.verses);
  }

  checkStage(content, error);

  const duaIds = new Set(content.duas.duas.map((d) => d.id));
  for (const id of duplicates(content.duas.duas.map((d) => d.id)))
    error('duas.json', `dua "${id}" is listed twice`);
  for (const dua of content.duas.duas) verse('duas.json', dua.verses);
  for (const group of [...content.duas.needs, ...content.duas.people]) {
    for (const id of [...group.duas, ...('also' in group ? (group.also ?? []) : [])]) {
      if (!duaIds.has(id)) error('duas.json', `"${group.id}" lists dua "${id}", which doesn't exist`);
    }
  }

  for (const slug of duplicates(content.feelingsIndex))
    error('feelings/index.json', `"${slug}" is listed twice`);
  for (const slug of content.feelingsIndex) {
    if (!content.feelings.has(slug))
      error('feelings/index.json', `lists "${slug}", but feelings/${slug}.json is missing`);
  }
  for (const [slug, feeling] of content.feelings) {
    const file = `feelings/${slug}.json`;
    if (!content.feelingsIndex.includes(slug))
      warn(file, 'not listed in feelings/index.json, so it is never shown');
    if (feeling.slug !== slug) error(file, `"slug" is "${feeling.slug}", but the file is ${slug}.json`);
    for (const step of feeling.steps) verse(file, step.verses);
    verse(file, feeling.dua.verses);
    if (feeling.dua.link && !duaIds.has(feeling.dua.link))
      error(file, `dua link "${feeling.dua.link}" doesn't exist`);
  }

  for (const [key, entry] of Object.entries(content.media)) {
    if (!options.publicFileExists(entry.src))
      error('media.json', `"${key}" points at ${entry.src}, which isn't in public/`);
  }
  for (const key of Object.values(content.site.heroes)) image('site.json', key);
  checkLanding(content, { error, image, verse });
  checkToday(content, { error, image, verse });
  checkSearch(content, error);
  checkExplore(content, { error, image });
  checkTheyAsk(content, { error, verse });

  return problems;
}

interface Reporters {
  error: (file: string, message: string) => void;
  image: (file: string, key: string) => void;
  verse: (file: string, key: string) => void;
}

function checkLanding(content: ContentBundle, { error, image, verse }: Reporters): void {
  const file = 'landing.json';
  const { landing } = content;
  const landingCopy = content.copy.landing ?? {};
  const label = (key: string) => {
    if (!landingCopy[key]) error(file, `"${key}" needs a label at landing.${key} in copy/en.json`);
  };

  for (const key of [landing.hero.still, landing.hero.word, landing.hero.bismillah, landing.story.image])
    image(file, key);
  for (const key of [landing.footer.painting, landing.footer.word]) image(file, key);
  image(file, landing.film.poster);
  image(file, landing.iphone.image);
  if (!content.surahs.get(landing.story.surah)?.moment) {
    error(file, `story surah ${landing.story.surah} needs a "moment" in its surah file`);
  }
  verse(file, landing.reader.verse);
  for (const slug of landing.feelings) {
    if (!content.feelings.has(slug)) error(file, `feeling "${slug}" has no feelings/${slug}.json`);
  }
  for (const slide of landing.wrapped) {
    image(file, slide.image);
    label(slide.line);
  }
  if (landing.ramadan.tonight > landing.ramadan.nights) error(file, 'ramadan.tonight is past the last night');
}

function checkToday(content: ContentBundle, { error, image }: Reporters): void {
  const file = 'today.json';
  const { today } = content;
  // A malformed locale makes Intl throw while Today renders, taking the page down.
  let locales: string[] = [];
  try {
    locales = Intl.DateTimeFormat.supportedLocalesOf(today.dateLocale);
  } catch {
    locales = [];
  }
  if (locales.length !== 1)
    error(file, `dateLocale "${today.dateLocale}" is not a locale this runtime can format`);
  const todayCopy = content.copy.today ?? {};
  const ordered = (slots: readonly { from: string }[], what: string) => {
    slots.forEach((slot, i) => {
      const prev = slots[i - 1];
      if (prev && prev.from >= slot.from)
        error(file, `${what} must be in time order with no repeats (${slot.from})`);
    });
  };
  ordered(today.periods, 'periods');
  ordered(today.greetings, 'greetings');
  for (const id of duplicates(today.periods.map((p) => p.id))) error(file, `period "${id}" appears twice`);
  for (const period of today.periods) image(file, period.scene);
  image(file, today.seasonScene);
  for (const greeting of today.greetings) {
    if (!todayCopy[greeting.copy])
      error(file, `greeting "${greeting.copy}" is not in the copy file's today group`);
  }
  // The story of the day opens the reader's story sheet and needs a Moment for its kicker.
  for (const n of today.storyOfDay) {
    const story = content.surahs.get(n);
    if (!story?.moment || !story.short || story.behind.length === 0) {
      error(file, `story-of-the-day surah ${n} needs a moment, a short line and a story behind it`);
    }
  }
  if ((content.surahs.get(today.fridaySurah)?.behind.length ?? 0) === 0) {
    error(file, `Friday's surah ${today.fridaySurah} needs a story behind it`);
  }
  for (const slug of today.feelings) {
    if (!content.feelingsIndex.includes(slug)) error(file, `feeling "${slug}" is not in feelings/index.json`);
  }
}

function checkSearch(content: ContentBundle, error: (file: string, message: string) => void): void {
  const file = 'search.json';
  const searchCopy = content.copy.search ?? {};
  const partIds = new Set(content.storyParts.map((p) => p.part));
  const checkKey = (key: string) => {
    if (!searchCopy[key]) error(file, `"${key}" needs a label at search.${key} in copy/en.json`);
  };
  for (const entry of content.search.defaults) {
    checkKey(entry.titleKey);
    checkKey(entry.subKey);
    if (entry.storyPart !== undefined && !partIds.has(entry.storyPart)) {
      error(file, `default "${entry.id}" points at story part ${entry.storyPart}, which doesn't exist`);
    }
  }
  for (const page of content.search.pages) {
    if (!content.copy.nav?.[page.id])
      error(file, `page "${page.id}" needs a label at nav.${page.id} in copy/en.json`);
    checkKey(page.subKey);
  }
  for (const shortcut of content.search.shortcuts) {
    checkKey(shortcut.titleKey);
    checkKey(shortcut.subKey);
  }
}

function checkExplore(content: ContentBundle, { error, image }: Pick<Reporters, 'error' | 'image'>): void {
  const file = 'explore.json';
  image(file, content.explore.hero);
  for (const id of duplicates(content.explore.cards.map((c) => c.id)))
    error(file, `card "${id}" is listed twice`);
  for (const card of content.explore.cards) image(file, card.image);

  const cardIds = new Set(content.explore.cards.map((c) => c.id));
  const placed = content.explore.categories.flatMap((c) => c.items);
  for (const id of duplicates(content.explore.categories.map((c) => c.id)))
    error(file, `category "${id}" is listed twice`);
  for (const category of content.explore.categories) {
    for (const id of category.items)
      if (!cardIds.has(id)) error(file, `category "${category.id}" names card "${id}", which doesn't exist`);
  }
  for (const id of duplicates(placed)) error(file, `card "${id}" is in the categories more than once`);
  for (const id of cardIds) if (!placed.includes(id)) error(file, `card "${id}" is in no category`);
}

function checkTheyAsk(content: ContentBundle, { error, verse }: Pick<Reporters, 'error' | 'verse'>): void {
  const file = 'they-ask.json';
  for (const id of duplicates(content.theyAsk.questions.map((q) => q.id)))
    error(file, `question "${id}" is listed twice`);
  for (const question of content.theyAsk.questions) {
    for (const key of question.verses) verse(file, key);
  }
}
