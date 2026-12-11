import { badRequest, readJsonBody } from '@/lib/auth/json-body';
import { preferenceBody } from '@/lib/auth/user-input';
import { withUser } from '@/lib/auth/with-user';
import { isTranslationOffered } from '@/lib/content/site';
import { preferences, saveFirstTranslation, saveReciter } from '@/lib/qf/user';
import { pickAccountPrefs } from '@/lib/reader/account-prefs';
import { getShownReciters } from '@/lib/reader/load-reciters';

export const dynamic = 'force-dynamic';

async function shownReciterIds(): Promise<number[]> {
  // Without the list we can't vouch for the account's reciter; the translation still comes through.
  return (await getShownReciters().catch(() => [])).map((reciter) => reciter.id);
}

/** The reader's quran.com reciter and translation, when this site offers them. */
export function GET(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const [view, reciterIds] = await Promise.all([preferences(token), shownReciterIds()]);
    return Response.json({ preferences: pickAccountPrefs(view, reciterIds) });
  });
}

/** A reciter or translation chosen here, saved to the account so quran.com plays and shows it too. */
export function POST(request: Request): Promise<Response> {
  return withUser(request, async (token) => {
    const body = await readJsonBody(request, preferenceBody);
    if (!body.ok) return body.response;
    const { reciterId, translationId } = body.data;
    if (reciterId !== undefined) {
      if (!(await shownReciterIds()).includes(reciterId)) return badRequest();
      await saveReciter(token, reciterId);
    }
    if (translationId !== undefined) {
      if (!isTranslationOffered(translationId)) return badRequest();
      await saveFirstTranslation(token, translationId);
    }
    return new Response(null, { status: 204 });
  });
}
