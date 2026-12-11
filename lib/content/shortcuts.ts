import data from '@/content/shortcuts.json';
import { copy, pageCopy } from './copy.ts';
import { shortcutsSchema } from './schemas.ts';

const parsed = shortcutsSchema.parse(data);

export interface ShortcutEntry {
  keys: string[];
  label: string;
}

export interface ShortcutsDialogData {
  kicker: string;
  title: string;
  closeAria: string;
  items: ShortcutEntry[];
}

export function getShortcuts(scope: 'reader' | 'mushaf'): ShortcutsDialogData {
  return {
    kicker: copy('shortcuts.kicker'),
    title: scope === 'reader' ? copy('shortcuts.readerTitle') : copy('shortcuts.mushafTitle'),
    closeAria: copy('shortcuts.closeAria'),
    items: parsed[scope].map((item) => ({
      keys: item.keys,
      label: pageCopy('shortcuts', item.labelKey),
    })),
  };
}
