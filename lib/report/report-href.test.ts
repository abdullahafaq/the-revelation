import { describe, expect, it } from 'vitest';
import { errorReportHref, type ReportTemplate, reportHref } from './report-href.ts';

const baseTemplate: ReportTemplate = {
  to: 'mailto:report@quranrevelation.org',
  subjectWithContext: 'Report: {context}',
  subjectDefault: 'Report: The Revelation',
  body: 'What seems wrong:\n\nSuggested correction:\n\nPage: {url}',
};

describe('reportHref', () => {
  it('builds a mailto link with encoded subject and body for a verse context', () => {
    const href = reportHref({
      context: 'Al-Kahf 18:10',
      url: 'https://quranrevelation.org/quran/18#ayah-10',
      template: baseTemplate,
    });

    expect(href.startsWith('mailto:report@quranrevelation.org?subject=')).toBe(true);
    expect(href).not.toContain('+');
    expect(href).toContain(`subject=${encodeURIComponent('Report: Al-Kahf 18:10')}`);
    expect(href).toContain(
      `body=${encodeURIComponent('What seems wrong:\n\nSuggested correction:\n\nPage: https://quranrevelation.org/quran/18#ayah-10')}`,
    );
  });

  it('falls back to subjectDefault when context is omitted or blank', () => {
    const href = reportHref({ context: '   ', template: baseTemplate });
    expect(href).toContain(`subject=${encodeURIComponent('Report: The Revelation')}`);
  });

  it('supports text/translation issue template with translation name', () => {
    const href = reportHref({
      context: 'Al-Kahf 18:10',
      url: 'https://quranrevelation.org/quran/18#ayah-10',
      translation: 'Saheeh International',
      template: {
        to: 'report@quranrevelation.org',
        subjectWithContext: 'Text or translation issue: {context}',
        subjectDefault: 'Text or translation issue',
        body: 'Translation: {translation}\n\nWhat seems wrong:\n\nPage: {url}',
      },
    });

    expect(href).toContain(`subject=${encodeURIComponent('Text or translation issue: Al-Kahf 18:10')}`);
    expect(href).toContain(encodeURIComponent('Translation: Saheeh International'));
  });
});

describe('errorReportHref', () => {
  const template = {
    to: 'mailto:report@quranrevelation.org',
    subject: 'A page broke',
    body: 'What happened:\n\nPage: {url}\nCode: {digest}',
  };
  const parts = (href: string) => {
    const url = new URL(href);
    return {
      to: url.pathname,
      subject: url.searchParams.get('subject'),
      body: url.searchParams.get('body'),
    };
  };

  it('carries the page and the digest, and nothing else about the error', () => {
    const error = Object.assign(new Error('secret message'), { digest: '2338473205' });
    const href = errorReportHref({
      error,
      address: 'https://quranrevelation.org/search?q=private&code=abc#part',
      template,
    });

    expect(parts(href)).toEqual({
      to: 'report@quranrevelation.org',
      subject: 'A page broke',
      body: 'What happened:\n\nPage: https://quranrevelation.org/search\nCode: 2338473205',
    });
  });

  it.each([
    ['an Error with no digest', new Error('secret message')],
    ['a thrown string', 'secret message'],
    ['null', null],
  ])('drops the code line for %s', (_name, error) => {
    const href = errorReportHref({ error, address: 'https://quranrevelation.org/today', template });
    expect(parts(href).body).toBe('What happened:\n\nPage: https://quranrevelation.org/today');
  });
});
