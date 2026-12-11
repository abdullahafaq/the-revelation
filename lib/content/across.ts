import acrossData from '@/content/across.json';
import { type AcrossContent, acrossSchema } from './schemas.ts';

const parsed = acrossSchema.parse(acrossData);

export function getAcross(): AcrossContent {
  return parsed;
}
