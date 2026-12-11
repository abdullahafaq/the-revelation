import { describe, expect, it } from 'vitest';
import { htmlToParagraphs, htmlToText, htmlToTranslationSegments } from './html-to-text.ts';

describe('htmlToParagraphs', () => {
  it('splits block elements and line breaks into paragraphs', () => {
    expect(htmlToParagraphs('<h2>Title</h2><p>One</p><p>Two<br>Three</p>')).toEqual([
      'Title',
      'One',
      'Two',
      'Three',
    ]);
  });

  it('drops footnote markers with their numbers', () => {
    expect(htmlToText('Read<sup foot_note="77">1</sup> in the name')).toBe('Read in the name');
  });

  it('decodes named and numeric entities after stripping tags', () => {
    expect(htmlToText('<p>A &amp; B &#8212; C&#x2019;s &quot;d&quot;&nbsp;e</p>')).toBe('A & B — C’s "d" e');
  });

  it('drops scripts, styles, comments and attributes', () => {
    const out = htmlToParagraphs(
      '<p onclick="x()">Hi</p><script>alert(1)</script><style>p{}</style><!-- a > b --><img src=x onerror=y>',
    );
    expect(out).toEqual(['Hi']);
    expect(htmlToText(`<a title="x>y" href='/z'>text</a>`)).toBe('text');
  });

  it('keeps a lone "<" and escaped markup as text, never as tags', () => {
    expect(htmlToText('if x < 5 the verse continues')).toBe('if x < 5 the verse continues');
    expect(htmlToText('a < b and <p>c</p> d')).toBe('a < b and c d');
    expect(htmlToText('&lt;b&gt;bold&lt;/b&gt;')).toBe('<b>bold</b>');
  });

  it('leaves out-of-range entities alone instead of throwing', () => {
    expect(htmlToText('a &#x110000; &#0; b')).toBe('a &#x110000; &#0; b');
  });

  it('collapses whitespace and skips empty paragraphs', () => {
    expect(htmlToParagraphs('<p>  a \n b  </p><p> </p>')).toEqual(['a b']);
  });
});

describe('htmlToParagraphs hardening', () => {
  it('flattens nested tags', () => {
    expect(htmlToParagraphs('<div><p><b><i>x</i></b> y</p></div>')).toEqual(['x y']);
  });

  it('removes script contents', () => {
    expect(htmlToParagraphs('<p>a</p><script>var secret = 1;</script><p>b</p>')).toEqual(['a', 'b']);
  });

  it('keeps link text and never emits a javascript: URL', () => {
    const out = htmlToParagraphs('<a href="javascript:alert(1)">link</a>');
    expect(out).toEqual(['link']);
    expect(JSON.stringify(out)).not.toContain('javascript:');
  });

  it('returns no paragraphs for empty input', () => {
    expect(htmlToParagraphs('')).toEqual([]);
  });

  it('keeps paragraph breaks across p and br', () => {
    expect(htmlToParagraphs('<p>one</p><p>two<br/>three</p>')).toEqual(['one', 'two', 'three']);
  });
});

describe('htmlToTranslationSegments', () => {
  it('extracts quoted and unquoted foot_note markers while sanitising surrounding text', () => {
    expect(
      htmlToTranslationSegments(
        'This is the Book<sup foot_note=312384>1</sup> about which there is no doubt.',
      ),
    ).toEqual([
      { kind: 'text', text: 'This is the Book' },
      { kind: 'footnote', id: 312384, label: '1' },
      { kind: 'text', text: ' about which there is no doubt.' },
    ]);
    expect(htmlToTranslationSegments('A &amp; B<sup foot_note="42">2</sup>')).toEqual([
      { kind: 'text', text: 'A & B' },
      { kind: 'footnote', id: 42, label: '2' },
    ]);
  });
});
