import 'server-only';

export interface QfCredentials {
  clientId: string;
  clientSecret: string;
}

let fromScript: QfCredentials | undefined;

/** Scripts run outside the Worker, so they load `.dev.vars` themselves and hand the values in. */
export function setQfCredentials(credentials: QfCredentials): void {
  fromScript = credentials;
}

/** QF client credentials from the Cloudflare env: `.dev.vars` in `pnpm dev`, secrets on Workers. */
export async function qfCredentials(): Promise<QfCredentials> {
  if (fromScript) return fromScript;
  // Imported lazily so scripts and tests never load the Workers adapter.
  const { getCloudflareContext } = await import('@opennextjs/cloudflare');
  const { env } = await getCloudflareContext({ async: true });
  const clientId = env.QF_CLIENT_ID;
  const clientSecret = env.QF_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error('QF_CLIENT_ID and QF_CLIENT_SECRET are not set');
  return { clientId, clientSecret };
}
