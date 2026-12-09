import { describe, expect, it } from 'vitest';
import { decodeEntities } from './entities.ts';

describe('decodeEntities', () => {
  it('decodes exactly once', () => {
    expect(decodeEntities('&lt;b&gt; &amp;amp;')).toBe('<b> &amp;');
    expect(decodeEntities('&quot;a&quot; &#39;b&#39; &#x27;c&#x27;')).toBe("\"a\" 'b' 'c'");
    expect(decodeEntities('plain')).toBe('plain');
  });

  it('decodes named entities case-insensitively and numeric ones in decimal or hex', () => {
    expect(decodeEntities('&AMP; &#8212; &#X2019;')).toBe('& — ’');
  });

  it('leaves unknown and out-of-range entities as written', () => {
    expect(decodeEntities('&bogus; &#x110000; &#0;')).toBe('&bogus; &#x110000; &#0;');
  });
});
