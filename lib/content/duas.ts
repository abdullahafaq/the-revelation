import data from '@/content/duas.json';
import { type DuasFile, duasSchema } from './schemas.ts';

const duas = duasSchema.parse(data);

export function getDuas(): DuasFile {
  return duas;
}
