import { getCloudflareContext } from '@opennextjs/cloudflare';
import { NO_STORE } from '@/lib/auth/request';
import { unsubscribe } from '@/lib/newsletter/resend';
import { emailFromToken } from '@/lib/newsletter/unsubscribe-token';

export const dynamic = 'force-dynamic';

/**
 * Takes an address off the list. POST only, since email apps open links to check them. The sealed token is the
 * permission, so there is no origin check: Gmail's own unsubscribe button posts here from outside. Our page
 * posts here too, with `page=1`, and goes back to the page with the answer.
 */
export async function POST(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const token = params.get('t');
  const { env } = await getCloudflareContext({ async: true });
  const email = env.SESSION_SECRET ? await emailFromToken(token, env.SESSION_SECRET) : null;
  const done = Boolean(email && env.RESEND_API_KEY && (await unsubscribe(email, env.RESEND_API_KEY)));

  if (params.get('page') === '1') {
    const answer = done ? 'done=1' : `failed=1&t=${encodeURIComponent(token ?? '')}`;
    return new Response(null, {
      status: 303,
      headers: { Location: `/unsubscribe?${answer}`, 'Cache-Control': NO_STORE },
    });
  }
  return new Response(null, {
    status: done ? 200 : email ? 502 : 400,
    headers: { 'Cache-Control': NO_STORE },
  });
}
