import data from '@/content/landing.json';
import { type Landing, landingSchema } from './schemas.ts';

const landing = landingSchema.parse(data);

export function getLanding(): Landing {
  return landing;
}
