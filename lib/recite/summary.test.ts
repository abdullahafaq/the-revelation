import { describe, expect, it } from 'vitest';
import { formatElapsed, formatSlipReason } from './summary.ts';

const COPY = { slipOmittedWord: 'missed a word', slipOther: 'needs review' };

describe('summary wording', () => {
  it('maps slip classes to plain English, with a fallback', () => {
    expect(formatSlipReason('omitted_word', COPY)).toBe('missed a word');
    expect(formatSlipReason('unknown', COPY)).toBe('needs review');
  });

  it('formats elapsed time as M:SS', () => {
    expect([0, 45, 134].map(formatElapsed)).toEqual(['0:00', '0:45', '2:14']);
  });
});
