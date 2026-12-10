import data from '@/content/they-ask.json';
import { type TheyAskFile, theyAskSchema } from './schemas.ts';

const theyAsk = theyAskSchema.parse(data);

export function getTheyAsk(): TheyAskFile {
  return theyAsk;
}
