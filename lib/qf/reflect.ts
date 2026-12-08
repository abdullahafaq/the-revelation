import 'server-only';
import { SURAH_COUNT } from '../quran/verse-key.ts';
import { excerpt } from '../text/excerpt.ts';
import { QfError } from './errors.ts';
import { qfGet } from './http.ts';
import { isReflectId, reflectPostUrl, reflectVerseUrl } from './reflect-urls.ts';
import { reflectFeedResponse } from './schemas.ts';
import type { ReflectFeed, ReflectKind, ReflectPost } from './types.ts';

const FEED_PATH = '/quran-reflect/v1/posts/feed';
const ENGLISH = 2;
const FETCH_LIMIT = 10;
const MAX_POSTS = 5;
const EXCERPT_CHARS = 600;
const EXCERPT_PARAGRAPHS = 6;
/** QF's post type ids: 1 = Reflection, 2 = Lesson. */
const POST_TYPE: Record<ReflectKind, number> = { reflections: 1, lessons: 2 };
/** QF's reviewStatus: 1 = reviewed (2 = pending review, 100 = legacy). */
const REVIEWED = 1;

type RawPost = ReturnType<typeof reflectFeedResponse.parse>['data'][number];

function authorName(author: RawPost['author']): string | null {
  if (!author) return null;
  const full = author.fullName?.trim();
  if (full) return full;
  const joined = `${author.firstName ?? ''} ${author.lastName ?? ''}`.trim();
  return joined || author.username?.trim() || null;
}

function toParagraphs(body: string): string[] {
  return body
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length > 0);
}

function toPost(raw: RawPost, kind: ReflectKind): ReflectPost | null {
  // A JSON number past 2^53 has already lost digits, so its URL would point at the wrong post.
  if (typeof raw.id === 'number' && !Number.isSafeInteger(raw.id)) return null;
  const id = String(raw.id);
  if (!isReflectId(id)) return null;
  if (raw.postTypeId !== POST_TYPE[kind]) return null;
  if (raw.draft === true || raw.reported === true) return null;
  if (raw.reviewStatus !== REVIEWED && raw.verified !== true) return null;
  const { paragraphs, truncated } = excerpt(toParagraphs(raw.body ?? ''), EXCERPT_CHARS, EXCERPT_PARAGRAPHS);
  if (paragraphs.length === 0) return null;
  return { id, author: authorName(raw.author), paragraphs, truncated, url: reflectPostUrl(id) };
}

/** Lessons or reflections on one verse from QuranReflect, filtered to reviewed posts. */
export async function getReflectFeed(surah: number, ayah: number, kind: ReflectKind): Promise<ReflectFeed> {
  if (!Number.isInteger(surah) || surah < 1 || surah > SURAH_COUNT)
    throw new QfError('bad_request', `surah ${surah}`);
  if (!Number.isInteger(ayah) || ayah < 1) throw new QfError('bad_request', `ayah ${ayah}`);

  const feed = await qfGet(
    FEED_PATH,
    {
      'filter[references][0][chapterId]': surah,
      'filter[references][0][from]': ayah,
      'filter[references][0][to]': ayah,
      'filter[postTypeIds]': POST_TYPE[kind],
      languages: ENGLISH,
      limit: FETCH_LIMIT,
    },
    reflectFeedResponse,
  );

  const posts = feed.data
    .map((raw) => toPost(raw, kind))
    .filter((post): post is ReflectPost => post !== null)
    .slice(0, MAX_POSTS);
  return { posts, total: feed.total, moreUrl: reflectVerseUrl(surah, ayah) };
}
