import { badRequest, readJsonBody } from '@/lib/auth/json-body';
import { bookmarkBody, singleVerseKey } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { QfError } from '@/lib/qf/errors';
import { addBookmark, listBookmarkKeys, removeBookmark } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

async function listKeys(token: string): Promise<string[]> {
  return (await listBookmarkKeys(token)).map((bookmark) => bookmark.key);
}

/** Every change answers the whole list, so the store never has to guess what QF kept. */
async function keys(token: string): Promise<Response> {
  return Response.json({ keys: await listKeys(token) });
}

/**
 * QF refuses a bookmark it already has (a 4xx, `bad_request`). If the verse is in the list after
 * all, the add is done: another tab or quran.com got there first.
 */
async function add(token: string, key: string): Promise<Response> {
  try {
    await addBookmark(token, key);
  } catch (error) {
    if (!(error instanceof QfError && error.kind === 'bad_request')) throw error;
    const after = await listKeys(token);
    if (!after.includes(key)) throw error;
    return Response.json({ keys: after });
  }
  return keys(token);
}

export function GET(request: Request): Promise<Response> {
  return withUser(request, keys);
}

export function POST(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const body = await readJsonBody(request, bookmarkBody);
    if (!body.ok) return body.response;
    return add(token, body.data.key);
  });
}

export function DELETE(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const key = singleVerseKey.safeParse(new URL(request.url).searchParams.get('key'));
    if (!key.success) return badRequest();
    await removeBookmark(token, key.data);
    return keys(token);
  });
}
