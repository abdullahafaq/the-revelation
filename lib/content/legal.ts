import data from '@/content/legal.json';
import { type LegalContent, legalSchema } from './schemas.ts';

const legal = legalSchema.parse(data);

export function getLegal(): LegalContent {
  return legal;
}
