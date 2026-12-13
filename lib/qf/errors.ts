import 'server-only';

export type QfErrorKind =
  | 'timeout'
  | 'network'
  | 'auth'
  | 'forbidden'
  | 'not_found'
  | 'bad_request'
  | 'rate_limited'
  | 'server'
  | 'parse'
  /** Our own: QF refuses to create a goal and no goal can be found to update. */
  | 'goal_conflict';

/**
 * Every failure from lib/qf. The message names the path and status only: never the token,
 * the query's user input or the response body (SECURITY.md rule 2). `issues` says where a body
 * broke its schema and how, for the development log; it never holds a value from the body.
 */
export class QfError extends Error {
  readonly kind: QfErrorKind;
  readonly status: number | undefined;
  readonly path: string;
  readonly issues: readonly string[];

  constructor(
    kind: QfErrorKind,
    path: string,
    status?: number,
    detail?: string,
    issues: readonly string[] = [],
  ) {
    super(`QF ${kind}${status ? ` (${status})` : ''} on ${path}${detail ? `: ${detail}` : ''}`);
    this.name = 'QfError';
    this.kind = kind;
    this.status = status;
    this.path = path;
    this.issues = issues;
  }
}

const MAX_ISSUES = 5;

/** Schema failures as `data.progress: invalid_type`: the path and zod's code, never the value. */
export function shapeIssues(issues: readonly { path: readonly PropertyKey[]; code: string }[]): string[] {
  return issues
    .slice(0, MAX_ISSUES)
    .map((issue) => `${issue.path.map(String).join('.') || '(root)'}: ${issue.code}`);
}

export function kindForStatus(status: number): QfErrorKind {
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 404) return 'not_found';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'server';
  return 'bad_request';
}

/** AbortSignal.timeout rejects with a TimeoutError; checked by name so it works in every runtime. */
export function isTimeout(cause: unknown): boolean {
  return cause instanceof Error && cause.name === 'TimeoutError';
}

/** Failures worth another try: QF is busy or briefly down, or the network hiccupped. */
export function isRetryable(kind: QfErrorKind): boolean {
  return kind === 'timeout' || kind === 'network' || kind === 'rate_limited' || kind === 'server';
}

/** Gateway timeouts (504, and Cloudflare's 522 and 524): QF may have done the work without saying so. */
const TIMED_OUT = new Set([504, 522, 524]);

/** True only when QF answered that it did not do the write; after a timeout nobody knows. */
export function wasNotSaved(error: unknown): error is QfError {
  if (!(error instanceof QfError)) return false;
  if (error.kind === 'rate_limited') return true;
  return error.kind === 'server' && !TIMED_OUT.has(error.status ?? 0);
}
