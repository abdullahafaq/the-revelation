import 'server-only';

/** The key material for our sealed cookies, from the Cloudflare env: `.dev.vars` in `pnpm dev`, a secret on Workers. */
export async function sessionSecret(): Promise<string> {
  // Imported lazily so tests never load the Workers adapter.
  const { getCloudflareContext } = await import('@opennextjs/cloudflare');
  const { env } = await getCloudflareContext({ async: true });
  const secret = env.SESSION_SECRET;
  if (!secret) throw new Error('SESSION_SECRET is not set');
  return secret;
}
