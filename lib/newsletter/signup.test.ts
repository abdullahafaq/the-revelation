import { describe, expect, it } from 'vitest';
import { signupBody } from './signup.ts';

describe('signupBody', () => {
  it('tidies the address', () => {
    expect(signupBody.parse({ email: '  Reader@Example.COM ' })).toEqual({
      email: 'reader@example.com',
      website: '',
    });
  });

  it.each(['', 'reader', 'reader@', 'a b@example.com', `${'a'.repeat(250)}@example.com`])(
    'refuses %j',
    (email) => {
      expect(signupBody.safeParse({ email }).success).toBe(false);
    },
  );

  it('refuses fields we never send', () => {
    expect(signupBody.safeParse({ email: 'a@example.com', name: 'x' }).success).toBe(false);
  });
});
