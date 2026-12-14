import { getCloudflareContext } from '@opennextjs/cloudflare';
import { readJsonBody } from '@/lib/auth/json-body';
import { isAllowedWrite, NO_STORE } from '@/lib/auth/request';
import { copy } from '@/lib/content/copy';
import { getLegal } from '@/lib/content/legal';
import { getSite } from '@/lib/content/site';
import { addSubscriber, sendEmail } from '@/lib/newsletter/resend';
import { signupBody } from '@/lib/newsletter/signup';
import { welcomeEmail } from '@/lib/newsletter/welcome-email';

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

  const { env, ctx } = await getCloudflareContext({ async: true });
  const reader = request.headers.get('cf-connecting-ip');
  if (reader && env.NEWSLETTER_LIMIT) {
    const { success } = await env.NEWSLETTER_LIMIT.limit({ key: reader });
    if (!success) return answer(429, { error: 'busy' });
  }
  if (!env.RESEND_API_KEY) return answer(503, { error: 'unavailable' });

  const { email } = body.data;
  const { added, isNew } = await addSubscriber(email, env.RESEND_API_KEY);
  if (!added) return answer(502, { error: 'upstream' });
  if (isNew) {
    const message = {
      ...welcomeEmail(),
      from: `${copy('welcomeEmail.from')} <${getSite().emailFrom}>`,
      // A real inbox, so "reply and we'll take you off" is true.
      replyTo: getLegal().contactEmail,
    };
    // After the answer: the reader shouldn't wait for an email to be sent.
    ctx.waitUntil(sendEmail(email, message, env.RESEND_API_KEY));
  }
  return answer(200, { ok: true });
}
