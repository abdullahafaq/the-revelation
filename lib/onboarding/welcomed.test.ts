import { describe, expect, it } from 'vitest';
import { ACCOUNT_SEEN_KEY } from '../account/seen.ts';
import { PROGRESS_KEYS } from '../progress/keys.ts';
import { clearWelcomed, getWelcomed, hasBeenWelcomed, setWelcomed, WELCOMED_KEY } from './welcomed.ts';

class FakeStorage implements Storage {
  data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

const broken = {
  getItem() {
    throw new DOMException('denied', 'SecurityError');
  },
  setItem() {
    throw new DOMException('denied', 'SecurityError');
  },
  removeItem() {
    throw new DOMException('denied', 'SecurityError');
  },
} as unknown as Storage;

describe('hasBeenWelcomed', () => {
  it('is false on a fresh device', () => {
    expect(hasBeenWelcomed(new FakeStorage())).toBe(false);
  });

  it('is true once the flag is set, and false again once cleared', () => {
    const storage = new FakeStorage();
    setWelcomed(storage);
    expect(storage.getItem(WELCOMED_KEY)).toBe('1');
    expect(getWelcomed(storage)).toBe(true);
    expect(hasBeenWelcomed(storage)).toBe(true);
    clearWelcomed(storage);
    expect(getWelcomed(storage)).toBe(false);
    expect(hasBeenWelcomed(storage)).toBe(false);
  });

  it.each([
    PROGRESS_KEYS.read,
    PROGRESS_KEYS.bookmarks,
    PROGRESS_KEYS.session,
    PROGRESS_KEYS.notes,
    PROGRESS_KEYS.goal,
  ])('counts a device already holding %s as welcomed', (key) => {
    const storage = new FakeStorage();
    storage.setItem(key, '{"1":"2026-12-01T00:00:00.000Z"}');
    expect(hasBeenWelcomed(storage)).toBe(true);
  });

  it('ignores empty progress values and prefs alone', () => {
    const storage = new FakeStorage();
    storage.setItem(PROGRESS_KEYS.bookmarks, '[]');
    storage.setItem(PROGRESS_KEYS.read, '{}');
    storage.setItem(PROGRESS_KEYS.goal, 'null');
    storage.setItem(PROGRESS_KEYS.prefs, '{"roadOrder":"rev"}');
    expect(hasBeenWelcomed(storage)).toBe(false);
  });

  it('counts a device last seen signed in as welcomed', () => {
    const storage = new FakeStorage();
    storage.setItem(ACCOUNT_SEEN_KEY, 'in');
    expect(hasBeenWelcomed(storage)).toBe(true);
    storage.setItem(ACCOUNT_SEEN_KEY, 'out');
    expect(hasBeenWelcomed(storage)).toBe(false);
  });

  it('counts no storage, or storage that throws, as welcomed', () => {
    expect(hasBeenWelcomed(null)).toBe(true);
    expect(hasBeenWelcomed(broken)).toBe(true);
  });

  it('never throws when storage refuses a write or a removal', () => {
    expect(() => setWelcomed(broken)).not.toThrow();
    expect(() => clearWelcomed(broken)).not.toThrow();
    expect(getWelcomed(broken)).toBe(false);
  });
});
