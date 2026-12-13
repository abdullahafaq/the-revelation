import data from '@/content/practise.json';
import { type PractiseContent, practiseContentSchema } from './schemas.ts';

const practise = practiseContentSchema.parse(data);

/** The Practise page's painting, quick sets and Test me's question size (content/practise.json). */
export function getPractiseContent(): PractiseContent {
  return practise;
}
