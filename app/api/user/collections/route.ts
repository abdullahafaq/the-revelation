import { badRequest, readJsonBody } from '@/lib/auth/json-body';
import { folderBody, singleVerseKey } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { createFolder, foldersOfVerse, listFolders } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** Every folder; with `?key=` also the ones that verse is in, for the Save to folder picker. */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const raw = new URL(request.url).searchParams.get('key');
    if (raw === null) return Response.json({ folders: await listFolders(token) });
    const key = singleVerseKey.safeParse(raw);
    if (!key.success) return badRequest();
    const folders = await listFolders(token);
    return Response.json({ folders, member: await foldersOfVerse(token, key.data) });
  });
}

export function POST(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const body = await readJsonBody(request, folderBody);
    if (!body.ok) return body.response;
    return Response.json({ folder: await createFolder(token, body.data.name) });
  });
}
