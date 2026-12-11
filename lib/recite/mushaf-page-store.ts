import { z } from 'zod';
import { MUSHAF_PAGES } from './mushaf-lines.ts';

export const MUSHAF_LAST_PAGE_KEY = 'rv:v1:mushaf-last-page';

const pageSchema = z.number().int().min(1).max(MUSHAF_PAGES);

function browserStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readLastMushafPage(storage: Storage | null = browserStorage()): number | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(MUSHAF_LAST_PAGE_KEY);
    if (!raw) return null;
    const parsed = pageSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function writeLastMushafPage(page: number, storage: Storage | null = browserStorage()): void {
  const parsed = pageSchema.safeParse(page);
  if (!parsed.success || !storage) return;
  try {
    storage.setItem(MUSHAF_LAST_PAGE_KEY, JSON.stringify(parsed.data));
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}
