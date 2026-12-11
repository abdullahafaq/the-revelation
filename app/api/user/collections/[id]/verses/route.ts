import { badRequest, readJsonBody } from '@/lib/auth/json-body';
import { bookmarkBody, folderId, singleVerseKey } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { QfError } from '@/lib/qf/errors';
import { addToFolder, foldersOfVerse, removeFromFolder } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

interface Context {
  params: Promise<{ id: string }>;
}

async function idFrom(context: Context): Promise<string | null> {
  const parsed = folderId.safeParse((await context.params).id);
  return parsed.success ? parsed.data : null;
}

/** Every change answers the verse's folders, so the picker shows what QF kept. */
async function membership(token: string, key: string): Promise<Response> {
  return Response.json({ member: await foldersOfVerse(token, key) });
}

/** QF refuses a verse the folder already holds; if it is there after all, the add is done. */
export async function POST(request: Request, context: Context): Promise<Response> {
  const id = await idFrom(context);
  return withUser(request, async (token) => {
    if (!id) return badRequest();
    const body = await readJsonBody(request, bookmarkBody);
    if (!body.ok) return body.response;
    try {
      await addToFolder(token, id, body.data.key);
    } catch (error) {
      if (!(error instanceof QfError && error.kind === 'bad_request')) throw error;
      if (!(await foldersOfVerse(token, body.data.key)).includes(id)) throw error;
    }
    return membership(token, body.data.key);
  });
}

export async function DELETE(request: Request, context: Context): Promise<Response> {
  const id = await idFrom(context);
  return withUser(request, async (token) => {
    const key = singleVerseKey.safeParse(new URL(request.url).searchParams.get('key'));
    if (!id || !key.success) return badRequest();
    await removeFromFolder(token, id, key.data);
    return membership(token, key.data);
  });
}
