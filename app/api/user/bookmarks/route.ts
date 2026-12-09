import { badRequest, readJsonBody } from '@/lib/auth/json-body';
import { bookmarkBody, singleVerseKey } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { addBookmark, listBookmarkKeys, removeBookmark } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** Every change answers the whole list, so the store never has to guess what QF kept. */
async function keys(token: string): Promise<Response> {
  const bookmarks = await listBookmarkKeys(token);
  return Response.json({ keys: bookmarks.map((bookmark) => bookmark.key) });
}

export function GET(request: Request): Promise<Response> {
  return withUser(request, keys);
}

export function POST(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const body = await readJsonBody(request, bookmarkBody);
    if (!body.ok) return body.response;
    await addBookmark(token, body.data.key);
    return keys(token);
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
