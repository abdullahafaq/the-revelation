import { badRequest, readJsonBody } from '@/lib/auth/json-body';
import { noteBody, verseKey } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { createNote, deleteNote, latestNote, noteForVerse, saveNote } from '@/lib/qf/user';

export const dynamic = 'force-dynamic';

/** The note on `?key=`, or with `?latest=1` the newest note (Today's journal card). */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const params = new URL(request.url).searchParams;
    if (params.get('latest') === '1') return Response.json({ note: await latestNote(token) });
    const key = verseKey.safeParse(params.get('key'));
    if (!key.success) return badRequest();
    const found = await noteForVerse(token, key.data);
    return Response.json({ note: found?.note ?? null });
  });
}

/** Appends a new note to the verse, leaving any note it has untouched (the sync's only way to add one). */
export function POST(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const body = await readJsonBody(request, noteBody);
    if (!body.ok) return body.response;
    return Response.json({ note: await createNote(token, body.data.key, body.data.text) });
  });
}

/** Saves the verse's one note: edits the newest exact note, or creates one. */
export function PUT(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const body = await readJsonBody(request, noteBody);
    if (!body.ok) return body.response;
    return Response.json({ note: await saveNote(token, body.data.key, body.data.text) });
  });
}

export function DELETE(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const key = verseKey.safeParse(new URL(request.url).searchParams.get('key'));
    if (!key.success) return badRequest();
    await deleteNote(token, key.data);
    return new Response(null, { status: 204 });
  });
}
