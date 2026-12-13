import type en from '@/content/copy/en.json';
import type { Reciter } from '../qf/types.ts';
import type { DayPart } from '../reader/ambient.ts';
import type { AmbientScene, ReaderImage } from '../reader/types.ts';

/** One surah on /ambient. Names come from Quran Foundation; `image` indexes the page's paintings. */
export interface AmbientSurah {
  number: number;
  name: string;
  nameArabic: string;
  meaning: string;
  versesCount: number;
  place: 'makkah' | 'madinah';
  /** 1-based place in the order of revelation. */
  revealed: number;
  image: number;
}

/** What the server hands /ambient. The paintings are listed once: nine of them cover all 114 surahs. */
export interface AmbientPageData {
  surahs: readonly AmbientSurah[];
  images: readonly ReaderImage[];
  suggested: number;
  shelves: readonly { id: string; title: string; surahs: readonly number[] }[];
  revelationOrder: readonly number[];
  reciters: Reciter[];
  defaultReciterId: number;
  calmReciterIds: number[];
  scenes: AmbientScene[];
  dayScenes: Record<DayPart, string>;
  translations: { id: number; name: string }[];
  defaultTranslationId: number;
}

export type AmbientPageCopy = (typeof en)['ambientPage'];
