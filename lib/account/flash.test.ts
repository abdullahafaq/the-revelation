import { describe, expect, it } from 'vitest';
import { takeFlash } from './flash.ts';

/** `document.cookie`: reads give every cookie, each write sets one. */
function fakeDocument(cookie: string) {
  const writes: string[] = [];
  return {
    writes,
    get cookie() {
      return cookie;
    },
    set cookie(value: string) {
      writes.push(value);
    },
  };
}

describe('takeFlash', () => {
  it('reads the sign-in result and clears it for the whole site', () => {
    const doc = fakeDocument('theme=night; rv_flash=signed-in; other=1');
    expect(takeFlash(doc)).toBe('signed-in');
    expect(doc.writes).toHaveLength(1);
    const [clear] = doc.writes;
    expect(clear).toMatch(/^rv_flash=;/);
    expect(clear).toMatch(/; Path=\/(;|$)/);
    expect(clear).toMatch(/Max-Age=0/);
  });

  it('reads a failed sign-in', () => {
    expect(takeFlash(fakeDocument('rv_flash=failed'))).toBe('failed');
  });

  it('is null and writes nothing when there is no flash', () => {
    const doc = fakeDocument('theme=night; rv_flash_other=signed-in');
    expect(takeFlash(doc)).toBeNull();
    expect(doc.writes).toEqual([]);
  });

  it('clears a flash it does not recognise without reporting it', () => {
    const doc = fakeDocument('rv_flash=<script>');
    expect(takeFlash(doc)).toBeNull();
    expect(doc.writes).toHaveLength(1);
  });
});
