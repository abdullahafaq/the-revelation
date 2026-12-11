/** Pure builder for `mailto:` report links (A1). */
export const DEFAULT_REPORT_EMAIL = 'report@quranrevelation.org';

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
