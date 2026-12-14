import data from '@/content/site.json';
import { type ReportTemplate, reportHref } from '../report/report-href.ts';
import { copy } from './copy.ts';
import { type Site, siteSchema } from './schemas.ts';

const site = siteSchema.parse(data);

export function getSite(): Site {
  return site;
}

/** Whether the reader offers a chapter reciter (D-033 hides ones whose timings aren't theirs). */
export function isReciterShown(id: number): boolean {
  return !site.quran.hiddenReciters.includes(id);
}

/** Whether the reader offers this translation id (D-086): the translation route serves no other. */
export function isTranslationOffered(id: number): boolean {
  return site.quran.translations.some((t) => t.id === id);
}

const REPORT_LINK_ID = 'report';

/** Where "Report an error" goes: the footer's report link, or the site itself if it was removed. */
function getReportHref(): string {
  return site.footerGroups.flatMap((g) => g.links).find((l) => l.id === REPORT_LINK_ID)?.href ?? site.url;
}

/** Standard report email template from site.json and copy/en.json. */
export function getReportTemplate(): ReportTemplate {
  return {
    to: getReportHref(),
    subjectWithContext: copy('report.subjectWithContext'),
    subjectDefault: copy('report.subjectDefault'),
    body: copy('report.body'),
  };
}

/** Text/translation issue email template for the reader's verse menu. */
export function getTextIssueReportTemplate(): ReportTemplate {
  return {
    to: getReportHref(),
    subjectWithContext: copy('report.textIssueSubject'),
    subjectDefault: copy('report.subjectDefault'),
    body: copy('report.textIssueBody'),
  };
}

/** Builds a contextual mailto: link for server-rendered pages. */
export function buildReportHref(options: { context?: string; path?: string } = {}): string {
  const url = options.path ? `${site.url}${options.path}` : site.url;
  return reportHref({ context: options.context, url, template: getReportTemplate() });
}
