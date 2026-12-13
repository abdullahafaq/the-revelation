import type en from '@/content/copy/en.json';
import type { Reciter } from '../qf/types.ts';
import type { DayPart } from '../reader/ambient.ts';
import type { AmbientScene, ReaderImage } from '../reader/types.ts';

/** One surah on /ambient. Names come from Quran Foundation; `image` is the player's painting for it, an index into the page's list. */
export interface AmbientSurah {
  number: number;
  name: string;
  nameArabic: string;
  meaning: string;
  versesCount: number;
  place: 'makkah' | 'madinah';
  /** 1-based place in the order of revelation. */
  revealed: number;
  /** How long the default reciter takes, in seconds; null when it couldn't be measured. */
  seconds: number | null;
  image: number;
}

/** A small painting for a card. */
export interface CardPainting {
  src: string;
  focal: string | null;
}

/** What the server hands /ambient. The paintings are listed once: nine of them cover all 114 surahs. */
export interface AmbientPageData {
  surahs: readonly AmbientSurah[];
  images: readonly ReaderImage[];
  /** The same paintings, small, for the Continue card. */
  cards: readonly CardPainting[];
  suggested: number;
  shelves: readonly { id: string; title: string; painting: CardPainting; surahs: readonly number[] }[];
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
