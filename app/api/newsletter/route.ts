import { getCloudflareContext } from '@opennextjs/cloudflare';
import { readJsonBody } from '@/lib/auth/json-body';
import { isAllowedWrite, NO_STORE } from '@/lib/auth/request';
import { addSubscriber } from '@/lib/newsletter/resend';
import { signupBody } from '@/lib/newsletter/signup';

export const dynamic = 'force-dynamic';

function answer(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': NO_STORE } });
}

/** The footer's signup. JSON from our own origin only, a few tries a minute, and the address goes straight to Resend. */
export async function POST(request: Request): Promise<Response> {
  if (!isAllowedWrite(request)) return answer(403, { error: 'forbidden' });
  const body = await readJsonBody(request, signupBody);
  if (!body.ok) return body.response;
  // A bot filled the hidden field: say yes, so it has nothing to learn, and add nobody.
  if (body.data.website) return answer(200, { ok: true });

  const { env } = await getCloudflareContext({ async: true });
  const reader = request.headers.get('cf-connecting-ip');
  if (reader && env.NEWSLETTER_LIMIT) {
    const { success } = await env.NEWSLETTER_LIMIT.limit({ key: reader });
    if (!success) return answer(429, { error: 'busy' });
  }
  if (!env.RESEND_API_KEY) return answer(503, { error: 'unavailable' });

  const added = await addSubscriber(body.data.email, env.RESEND_API_KEY);
  return added === 'ok' ? answer(200, { ok: true }) : answer(502, { error: 'upstream' });
}
