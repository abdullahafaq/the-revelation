import { createHash, createSign, generateKeyPairSync, randomBytes } from 'node:crypto';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';

// A stand-in for Quran ID and the QF User API, so the e2e suite signs in without the real thing.
// Everything is in memory; `/__control` lets a test change its behaviour and read what it stored.

const PORT = 4010;
// IPv4 only: the browser and Node's fetch both fall back to 127.0.0.1 for `localhost`, and the ID
// token's issuer stays the `localhost` origin the dev server is given.
const HOST = '127.0.0.1';
const ORIGIN = `http://localhost:${PORT}`;
const KID = 'mock-key-1';
const PAGE_SIZE_DEFAULT = 20;

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: KID, use: 'sig', alg: 'RS256' };

interface Control {
  failRefresh: boolean;
  firstName: string | null;
  expiresIn: number;
  /** Holds each bookmark list answer this long, as read when asked, so a test can race it. */
  delayBookmarksMs: number;
  /** The status every activity write is refused with; 0 saves it. */
  failActivity: number;
}

/** One `POST /activity-days` as it arrived, with the zone it named. */
interface ActivityWrite {
  timezone: string;
  body: Record<string, unknown>;
}

interface AuthRequest {
  challenge: string;
  nonce: string;
  redirectUri: string;
  clientId: string;
}

interface Note {
  id: string;
  body: string;
  ranges: string[];
  updatedAt: string;
}

interface Bookmark {
  id: string;
  key: number;
  verseNumber: number;
  mushafId: number;
  collections: Set<string>;
}

interface StoredGoal {
  id: string;
  type: string;
  amount: string;
  duration: number;
}

interface Session {
  chapterNumber: number;
  verseNumber: number;
  updatedAt: string;
}

const initialControl = (): Control => ({
  failRefresh: false,
  firstName: 'Sara',
  expiresIn: 3600,
  delayBookmarksMs: 0,
  failActivity: 0,
});

let control = initialControl();
let authRequests = new Map<string, AuthRequest>();
let accessTokens = new Map<string, number>();
let refreshTokens = new Map<string, { clientId: string }>();
let revoked = 0;
let bookmarks: Bookmark[] = [];
let notes: Note[] = [];
let sessions: Session[] = [];
let activity: ActivityWrite[] = [];
let goal: StoredGoal | null = null;
let nextId = 1;

function storedGoal(goalId: string, body: Record<string, unknown>): StoredGoal {
  return {
    id: goalId,
    type: String(body.type ?? ''),
    amount: String(body.amount ?? ''),
    duration: Number(body.duration ?? 0),
  };
}

function reset(): void {
  control = initialControl();
  authRequests = new Map();
  accessTokens = new Map();
  refreshTokens = new Map();
  revoked = 0;
  bookmarks = [];
  notes = [];
  sessions = [];
  activity = [];
  goal = null;
  nextId = 1;
}

const token = () => randomBytes(24).toString('base64url');
const id = () => `mock-${nextId++}`;
const b64 = (value: string | Buffer) => Buffer.from(value).toString('base64url');

function signIdToken(clientId: string, nonce: string): string {
  const now = Math.floor(Date.now() / 1000);
  const claims: Record<string, unknown> = {
    sub: 'mock-user',
    iss: ORIGIN,
    aud: [clientId],
    exp: now + 3600,
    iat: now,
    nonce,
  };
  if (control.firstName !== null) claims.first_name = control.firstName;
  const input = `${b64(JSON.stringify({ alg: 'RS256', kid: KID, typ: 'JWT' }))}.${b64(JSON.stringify(claims))}`;
  const signature = createSign('RSA-SHA256').update(input).sign(privateKey);
  return `${input}.${b64(signature)}`;
}

function send(
  res: ServerResponse,
  status: number,
  body?: unknown,
  headers: Record<string, string> = {},
): void {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers });
  res.end(payload);
}

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString();
}

function parseJson(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text);
    return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function basicClientId(req: IncomingMessage): string | null {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Basic ')) return null;
  const decoded = Buffer.from(header.slice(6), 'base64').toString();
  const clientId = decoded.split(':')[0];
  return clientId ? clientId : null;
}

function s256(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

function issueTokens(clientId: string, extra: { idToken?: string }): Record<string, unknown> {
  const access = token();
  accessTokens.set(access, Date.now() + control.expiresIn * 1000);
  const refresh = token();
  refreshTokens.set(refresh, { clientId });
  return {
    access_token: access,
    expires_in: control.expiresIn,
    refresh_token: refresh,
    scope: 'openid offline_access',
    token_type: 'bearer',
    ...(extra.idToken && { id_token: extra.idToken }),
  };
}

function authorize(url: URL, res: ServerResponse): void {
  const q = url.searchParams;
  const redirectUri = q.get('redirect_uri');
  const state = q.get('state');
  if (q.get('response_type') !== 'code' || q.get('code_challenge_method') !== 'S256' || !redirectUri) {
    send(res, 400, { error: 'invalid_request' });
    return;
  }
  const code = token();
  authRequests.set(code, {
    challenge: q.get('code_challenge') ?? '',
    nonce: q.get('nonce') ?? '',
    redirectUri,
    clientId: q.get('client_id') ?? '',
  });
  const back = new URL(redirectUri);
  back.searchParams.set('code', code);
  if (state) back.searchParams.set('state', state);
  res.writeHead(302, { location: back.toString(), 'cache-control': 'no-store' });
  res.end();
}

async function tokenEndpoint(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const clientId = basicClientId(req);
  if (!clientId) return send(res, 401, { error: 'invalid_client' });
  const form = new URLSearchParams(await readBody(req));
  const grant = form.get('grant_type');

  if (grant === 'authorization_code') {
    const code = form.get('code') ?? '';
    const pending = authRequests.get(code);
    authRequests.delete(code);
    const verifier = form.get('code_verifier') ?? '';
    if (
      !pending ||
      pending.redirectUri !== form.get('redirect_uri') ||
      s256(verifier) !== pending.challenge
    ) {
      return send(res, 400, { error: 'invalid_grant' });
    }
    return send(res, 200, issueTokens(clientId, { idToken: signIdToken(clientId, pending.nonce) }));
  }

  if (grant === 'refresh_token') {
    const refresh = form.get('refresh_token') ?? '';
    const known = refreshTokens.get(refresh);
    // Rotation: a refresh token works once, so replaying one is the same as an unknown one.
    refreshTokens.delete(refresh);
    if (!known || control.failRefresh) return send(res, 400, { error: 'invalid_grant' });
    return send(res, 200, issueTokens(known.clientId, {}));
  }

  return send(res, 400, { error: 'unsupported_grant_type' });
}

async function revoke(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const form = new URLSearchParams(await readBody(req));
  const refresh = form.get('token') ?? '';
  if (refreshTokens.delete(refresh)) revoked++;
  send(res, 200, {});
}

const unauthorized = (res: ServerResponse) =>
  send(res, 401, { message: 'Unauthorized', type: 'unauthorized', success: false });

const paginate = <T>(items: T[], cursor: string | null, size: number) => {
  const start = Number(cursor ?? 0) || 0;
  const slice = items.slice(start, start + size);
  const end = start + slice.length;
  const hasNextPage = end < items.length;
  // QF's cursors may be null on the last page; sending them so keeps our parsing honest.
  return { data: slice, pagination: { hasNextPage, endCursor: hasNextPage ? String(end) : null } };
};

const stamp = () => new Date().toISOString();

/** A plan before any reading today. QF's spec lets each of these be null; sending null catches a schema that refuses it. */
const emptyPlanDay = () => ({
  id: id(),
  date: stamp().slice(0, 10),
  type: 'QURAN',
  mushafId: 4,
  progress: null,
  ranges: null,
  pagesRead: null,
  secondsRead: null,
  versesRead: null,
  manuallyAddedSeconds: null,
  dailyTargetPages: null,
  dailyTargetSeconds: null,
  dailyTargetRanges: null,
  remainingDailyTargetRanges: null,
});
const encode = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
const startOf = (range: string) => range.split('-')[0] ?? '';

const ACTIVITY_RANGE = /^(\d+):(\d+)-(\d+):(\d+)$/;

/** QF's own rules for a QURAN activity write: every field, at least one second and one range. */
function isQuranActivity(body: Record<string, unknown>): boolean {
  return (
    body.type === 'QURAN' &&
    Number.isInteger(body.seconds) &&
    Number(body.seconds) >= 1 &&
    Number.isInteger(body.mushafId) &&
    Array.isArray(body.ranges) &&
    body.ranges.length > 0 &&
    body.ranges.every((range) => ACTIVITY_RANGE.test(String(range)))
  );
}

/** Today, from what was written: each ayah once, the seconds added up. */
function activityDays() {
  if (activity.length === 0) return [];
  const read = new Set<string>();
  let secondsRead = 0;
  for (const { body } of activity) {
    secondsRead += Number(body.seconds);
    for (const range of body.ranges as string[]) {
      const [, surah, from, , to] = ACTIVITY_RANGE.exec(range) ?? [];
      for (let ayah = Number(from); ayah <= Number(to); ayah += 1) read.add(`${surah}:${ayah}`);
    }
  }
  const zone = activity[0]?.timezone || 'UTC';
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date());
  return [{ id: 'ad-1', date, type: 'QURAN', versesRead: read.size, secondsRead, mushafId: 2 }];
}

const asBookmark = (b: Bookmark) => ({
  id: b.id,
  type: 'ayah',
  key: b.key,
  verseNumber: b.verseNumber,
  mushafId: b.mushafId,
  createdAt: stamp(),
});

async function userApi(req: IncomingMessage, res: ServerResponse, url: URL): Promise<void> {
  const access = String(req.headers['x-auth-token'] ?? '');
  const expires = accessTokens.get(access);
  if (expires === undefined || expires <= Date.now() || !req.headers['x-client-id']) return unauthorized(res);

  const method = req.method ?? 'GET';
  const path = url.pathname.slice('/auth/v1'.length);
  const q = url.searchParams;
  const body =
    method === 'POST' || method === 'PATCH' || method === 'PUT' || method === 'DELETE'
      ? parseJson(await readBody(req))
      : {};
  const size = Number(q.get('first') ?? q.get('limit') ?? PAGE_SIZE_DEFAULT) || PAGE_SIZE_DEFAULT;

  if (path === '/bookmarks' && method === 'GET') {
    const mushaf = Number(q.get('mushafId'));
    const mine = bookmarks.filter((b) => b.mushafId === mushaf);
    const result = paginate(mine, q.get('after'), size);
    const answer = { ...result, data: result.data.map(asBookmark) };
    if (control.delayBookmarksMs > 0) await new Promise((r) => setTimeout(r, control.delayBookmarksMs));
    return send(res, 200, answer);
  }
  if (path === '/bookmarks' && method === 'POST') {
    const key = Number(body.key);
    const verseNumber = Number(body.verseNumber);
    const mushafId = Number(body.mushafId);
    let found = bookmarks.find(
      (b) => b.key === key && b.verseNumber === verseNumber && b.mushafId === mushafId,
    );
    if (!found) {
      found = { id: id(), key, verseNumber, mushafId, collections: new Set(['__default__']) };
      bookmarks.push(found);
    }
    return send(res, 200, { success: true, data: asBookmark(found) });
  }
  if (path === '/bookmarks/collections' && method === 'GET') {
    const found = bookmarks.find(
      (b) =>
        b.key === Number(q.get('key')) &&
        b.verseNumber === Number(q.get('verseNumber')) &&
        b.mushafId === Number(q.get('mushafId')),
    );
    if (!found) return send(res, 404, { message: 'Not found', type: 'not_found', success: false });
    const includeDefault = q.get('includeDefault') === 'true';
    const ids = [...found.collections].filter((c) => includeDefault || c !== '__default__');
    return send(res, 200, { success: true, data: ids });
  }
  const collectionBookmarkId = /^\/collections\/([^/]+)\/bookmarks$/.exec(path)?.[1];
  if (collectionBookmarkId && method === 'DELETE') {
    const found = bookmarks.find(
      (b) =>
        b.key === Number(body.key) &&
        b.verseNumber === Number(body.verseNumber) &&
        b.mushafId === Number(body.mushafId),
    );
    if (!found) return send(res, 404, { message: 'Not found', type: 'not_found', success: false });
    found.collections.delete(decodeURIComponent(collectionBookmarkId));
    if (found.collections.size === 0) bookmarks = bookmarks.filter((b) => b !== found);
    return send(res, 200, { success: true });
  }
  if (path === '/bookmarks/bookmark' && method === 'GET') {
    const found = bookmarks.find(
      (b) =>
        b.key === Number(q.get('key')) &&
        b.verseNumber === Number(q.get('verseNumber')) &&
        b.mushafId === Number(q.get('mushafId')),
    );
    return found
      ? send(res, 200, { success: true, data: asBookmark(found) })
      : send(res, 404, { message: 'Not found', type: 'not_found', success: false });
  }
  const bookmarkId = /^\/bookmarks\/([^/]+)$/.exec(path)?.[1];
  if (bookmarkId && method === 'DELETE') {
    const targetId = decodeURIComponent(bookmarkId);
    const found = bookmarks.find((b) => b.id === targetId);
    if (!found) return send(res, 404, { message: 'Not found', type: 'not_found', success: false });
    // Real QF only drops orphan bookmarks here; attached ones stay while still answering 200.
    if (found.collections.size === 0) bookmarks = bookmarks.filter((b) => b.id !== targetId);
    return send(res, 200, { success: true });
  }

  if (path === '/reading-sessions' && method === 'GET') {
    return send(res, 200, { data: sessions.slice(0, size), pagination: { hasNextPage: false } });
  }
  if (path === '/reading-sessions' && method === 'POST') {
    const session = {
      chapterNumber: Number(body.chapterNumber),
      verseNumber: Number(body.verseNumber),
      updatedAt: stamp(),
    };
    sessions.unshift(session);
    return send(res, 200, { success: true, data: { id: id(), ...session } });
  }

  if (path === '/notes' && method === 'GET') {
    const sorted = [...notes].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    return send(res, 200, paginate(sorted, q.get('cursor'), size));
  }
  const byVerse = /^\/notes\/by-verse\/([^/]+)$/.exec(path)?.[1];
  if (byVerse && method === 'GET') {
    // As QF does since December 2026: the verse belongs in the path alone.
    if (q.has('verseKey')) return send(res, 422, { message: 'Validation Error', success: false });
    const verseKey = decodeURIComponent(byVerse);
    const mine = notes.filter((n) => n.ranges.some((r) => startOf(r) === verseKey));
    return send(res, 200, paginate(mine, q.get('cursor'), size));
  }
  if (path === '/notes' && method === 'POST') {
    const ranges = Array.isArray(body.ranges) ? body.ranges.map(String) : [];
    const note = { id: id(), body: encode(String(body.body ?? '')), ranges, updatedAt: stamp() };
    notes.push(note);
    return send(res, 200, { success: true, data: note });
  }
  const noteId = /^\/notes\/([^/]+)$/.exec(path)?.[1];
  const note = noteId ? notes.find((n) => n.id === decodeURIComponent(noteId)) : undefined;
  if (noteId && method === 'PATCH') {
    if (!note) return send(res, 404, { message: 'Not found', type: 'not_found', success: false });
    note.body = encode(String(body.body ?? ''));
    note.updatedAt = stamp();
    return send(res, 200, { success: true, data: note });
  }
  if (noteId && method === 'DELETE') {
    if (!note) return send(res, 404, { message: 'Not found', type: 'not_found', success: false });
    notes = notes.filter((n) => n !== note);
    return send(res, 200, { success: true });
  }

  if (path === '/goals/get-todays-plan' && method === 'GET') {
    // Like QF, a plan is per goal type: a goal made as another type answers hasGoal false here.
    const mine = goal !== null && goal.type === q.get('type');
    return send(res, 200, {
      success: true,
      data: mine ? { ...emptyPlanDay(), hasGoal: true, goalId: goal?.id } : { hasGoal: false },
    });
  }
  if (path === '/goals' && method === 'POST') {
    if (goal) return send(res, 409, { message: 'Goal already exists', type: 'conflict', success: false });
    goal = storedGoal(id(), body);
    return send(res, 200, { success: true, data: { id: goal.id } });
  }
  const goalId = /^\/goals\/([^/]+)$/.exec(path)?.[1];
  if (goalId && (method === 'PUT' || method === 'DELETE')) {
    if (!goal || goal.id !== decodeURIComponent(goalId))
      return send(res, 404, { message: 'Not found', type: 'not_found', success: false });
    if (method === 'DELETE') {
      goal = null;
      return send(res, 200, { success: true, data: { message: 'deleted' } });
    }
    goal = storedGoal(goal.id, body);
    return send(res, 200, { success: true, data: {} });
  }
  if (path === '/activity-days' && method === 'GET') {
    return send(res, 200, { data: activityDays(), pagination: { hasNextPage: false } });
  }
  if (path === '/activity-days' && method === 'POST') {
    if (control.failActivity > 0)
      return send(res, control.failActivity, { message: 'Refused', type: 'error', success: false });
    if (!isQuranActivity(body))
      return send(res, 422, { message: 'Invalid', type: 'invalid_request', success: false });
    activity.push({ timezone: String(req.headers['x-timezone'] ?? ''), body });
    return send(res, 200, { success: true, data: {} });
  }
  if (path === '/preferences' && method === 'GET') {
    return send(res, 200, { success: true, data: {} });
  }
  send(res, 404, { message: 'Not found', type: 'not_found', success: false });
}

async function controlEndpoint(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === 'POST') {
    const body = parseJson(await readBody(req));
    if (body.reset === true) reset();
    if (typeof body.failRefresh === 'boolean') control.failRefresh = body.failRefresh;
    if (typeof body.firstName === 'string' || body.firstName === null) control.firstName = body.firstName;
    if (typeof body.expiresIn === 'number' && body.expiresIn > 0) control.expiresIn = body.expiresIn;
    if (typeof body.delayBookmarksMs === 'number' && body.delayBookmarksMs >= 0) {
      control.delayBookmarksMs = body.delayBookmarksMs;
    }
    if (typeof body.failActivity === 'number') control.failActivity = body.failActivity;
    const seeded = body.goal;
    if (seeded === null) goal = null;
    else if (seeded !== undefined && typeof seeded === 'object') {
      goal = storedGoal(id(), seeded as Record<string, unknown>);
    }
  }
  send(res, 200, {
    control,
    goal,
    bookmarks: bookmarks.map((b) => `${b.key}:${b.verseNumber}`),
    notes: notes.map((n) => ({ id: n.id, body: n.body, ranges: n.ranges })),
    session: sessions[0] ?? null,
    activity,
    revoked,
  });
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', ORIGIN);
  const run = async () => {
    if (url.pathname === '/.well-known/jwks.json') return send(res, 200, { keys: [jwk] });
    if (url.pathname === '/oauth2/auth') return authorize(url, res);
    if (url.pathname === '/oauth2/token' && req.method === 'POST') return tokenEndpoint(req, res);
    if (url.pathname === '/oauth2/revoke' && req.method === 'POST') return revoke(req, res);
    if (url.pathname === '/__control') return controlEndpoint(req, res);
    if (url.pathname.startsWith('/auth/v1/')) return userApi(req, res, url);
    send(res, 404, { error: 'not_found' });
  };
  run().catch(() => send(res, 500, { error: 'mock_error' }));
}).listen(PORT, HOST, () => {
  console.log(`mock QF on :${PORT}`);
});
