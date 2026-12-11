import { badRequest, readJsonBody } from '@/lib/auth/json-body';
import { folderBody, folderId } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { deleteFolder, folderKeys, renameFolder } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

interface Context {
  params: Promise<{ id: string }>;
}

async function idFrom(context: Context): Promise<string | null> {
  const parsed = folderId.safeParse((await context.params).id);
  return parsed.success ? parsed.data : null;
}

export async function GET(request: Request, context: Context): Promise<Response> {
  const id = await idFrom(context);
  return withUser(request, async (token) =>
    id ? Response.json({ keys: await folderKeys(token, id) }) : badRequest(),
  );
}

export async function PATCH(request: Request, context: Context): Promise<Response> {
  const id = await idFrom(context);
  return withUser(request, async (token) => {
    if (!id) return badRequest();
    const body = await readJsonBody(request, folderBody);
    if (!body.ok) return body.response;
    await renameFolder(token, id, body.data.name);
    return Response.json({ ok: true });
  });
}

export async function DELETE(request: Request, context: Context): Promise<Response> {
  const id = await idFrom(context);
  return withUser(request, async (token) => {
    if (!id) return badRequest();
    await deleteFolder(token, id);
    return Response.json({ ok: true });
  });
}
