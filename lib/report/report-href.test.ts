import { describe, expect, it } from 'vitest';
import { type ReportTemplate, reportHref } from './report-href.ts';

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
