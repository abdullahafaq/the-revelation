/** Pure builder for `mailto:` report links (A1). */
const DEFAULT_REPORT_EMAIL = 'report@quranrevelation.org';

export interface ReportTemplate {
  /** Destination address, with or without a `mailto:` prefix. */
  to?: string | undefined;
  /** Subject template when `context` is provided, e.g. `"Report: {context}"`. */
  subjectWithContext: string;
  /** Subject used when `context` is omitted or empty. */
  subjectDefault: string;
  /** Body template supporting `{url}` and `{translation}` placeholders. */
  body: string;
}

export interface ReportHrefOptions {
  context?: string | undefined;
  url?: string | undefined;
  translation?: string | undefined;
  template: ReportTemplate;
}

/**
 * Returns a `mailto:` link with RFC-6068 percent-encoded subject and body
 * (using `%20` for spaces rather than `+`, which some mail clients print literally).
 */
export function reportHref({ context, url, translation, template }: ReportHrefOptions): string {
  const rawTo = (template.to ?? DEFAULT_REPORT_EMAIL).trim();
  const address = rawTo.replace(/^mailto:/i, '') || DEFAULT_REPORT_EMAIL;
  const trimmedContext = context?.trim();
  const subject = trimmedContext
    ? template.subjectWithContext.replaceAll('{context}', trimmedContext)
    : template.subjectDefault;
  const body = template.body
    .replaceAll('{url}', url?.trim() ?? '')
    .replaceAll('{translation}', translation?.trim() ?? '');

  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

interface ErrorReportTemplate {
  to: string;
  subject: string;
  /** Supports `{url}` and `{digest}`; a line with `{digest}` is dropped when the error has none. */
  body: string;
}

interface ErrorReportOptions {
  /** Whatever was thrown: it may not be an `Error`. */
  error: unknown;
  /** The page's full address. */
  address: string;
  template: ErrorReportTemplate;
}

/** Next's hash of a server error, which finds it in the logs without saying what it was. */
function digestOf(error: unknown): string | null {
  if (typeof error !== 'object' || error === null || !('digest' in error)) return null;
  return typeof error.digest === 'string' && error.digest ? error.digest : null;
}

/** The address without its query or hash, which can hold a search or a sign-in code. */
function pageOf(address: string): string {
  const url = URL.parse(address);
  return url ? url.origin + url.pathname : '';
}

/**
 * The report link on an error page. It carries the page and the digest only: an error's message or
 * stack could hold something private.
 */
export function errorReportHref({ error, address, template }: ErrorReportOptions): string {
  const digest = digestOf(error);
  const body = template.body
    .split('\n')
    .filter((line) => digest !== null || !line.includes('{digest}'))
    .join('\n')
    .replaceAll('{digest}', () => digest ?? '');
  return reportHref({
    url: pageOf(address),
    template: {
      to: template.to,
      subjectWithContext: template.subject,
      subjectDefault: template.subject,
      body,
    },
  });
}
