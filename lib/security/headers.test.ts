import { describe, expect, it } from 'vitest';
import { contentSecurityPolicy, securityHeaders } from './headers.ts';

const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `));

describe('contentSecurityPolicy', () => {
  it('never allows eval or framing in production', () => {
    const csp = contentSecurityPolicy({ dev: false });
    expect(csp).not.toContain('unsafe-eval');
    expect(directive(csp, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive(csp, 'object-src')).toBe("object-src 'none'");
    expect(csp).toContain('upgrade-insecure-requests');
  });

  it('allows eval and the dev websocket only in development', () => {
    const csp = contentSecurityPolicy({ dev: true });
    expect(directive(csp, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(csp, 'connect-src')).toContain('ws:');
    expect(csp).not.toContain('upgrade-insecure-requests');
  });

  it('adds allowlisted hosts to their directive only', () => {
    const csp = contentSecurityPolicy({ dev: false, allow: { 'media-src': ['https://audio.example'] } });
    expect(directive(csp, 'media-src')).toBe("media-src 'self' https://audio.example");
    expect(directive(csp, 'connect-src')).toBe("connect-src 'self'");
  });

  it('frames nothing but our own pages and the hosts allowed', () => {
    expect(directive(contentSecurityPolicy({ dev: false }), 'frame-src')).toBe("frame-src 'self'");
    const csp = contentSecurityPolicy({ dev: false, allow: { 'frame-src': ['https://film.example'] } });
    expect(directive(csp, 'frame-src')).toBe("frame-src 'self' https://film.example");
  });

  it('adds allowlisted script hosts after the base sources', () => {
    const csp = contentSecurityPolicy({ dev: false, allow: { 'script-src': ['https://tag.example'] } });
    expect(directive(csp, 'script-src')).toBe("script-src 'self' 'unsafe-inline' https://tag.example");
  });
});

describe('securityHeaders', () => {
  it('sends HSTS in production but not in development', () => {
    const keys = (dev: boolean) => securityHeaders({ dev }).map((h) => h.key);
    expect(keys(false)).toContain('Strict-Transport-Security');
    expect(keys(true)).not.toContain('Strict-Transport-Security');
    expect(keys(false)).toEqual(
      expect.arrayContaining(['X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy']),
    );
    const permissions = securityHeaders({ dev: false }).find((h) => h.key === 'Permissions-Policy');
    expect(permissions?.value).toContain('microphone=(self)');
  });
});
