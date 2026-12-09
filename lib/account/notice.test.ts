import { describe, expect, it } from 'vitest';
import { accountNotice } from './notice.ts';

const base = { status: 'signed-in', busy: false, flash: null, expired: false } as const;

describe('accountNotice', () => {
  it('waits while the account loads or the sync sheet may show', () => {
    expect(accountNotice({ ...base, status: 'loading', flash: 'signed-in' })).toBeNull();
    expect(accountNotice({ ...base, busy: true, flash: 'signed-in' })).toBeNull();
    expect(accountNotice({ ...base, busy: true, expired: true })).toBeNull();
  });

  it('tells the sign-in result, then an expiry', () => {
    expect(accountNotice({ ...base, flash: 'signed-in' })).toBe('signed-in');
    expect(accountNotice({ ...base, status: 'signed-out', flash: 'failed' })).toBe('failed');
    expect(accountNotice({ ...base, status: 'signed-out', expired: true })).toBe('expired');
    expect(accountNotice(base)).toBeNull();
  });

  it('drops a held "signed in" once the reader is signed out, without a word', () => {
    expect(accountNotice({ ...base, status: 'signed-out', flash: 'signed-in' })).toBe('drop');
    expect(accountNotice({ ...base, status: 'signed-out', busy: true, flash: 'signed-in' })).toBe('drop');
  });
});
