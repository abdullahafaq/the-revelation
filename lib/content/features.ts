import data from '@/content/features.json';
import { type FeatureGroup, featuresSchema } from './schemas.ts';

const features = featuresSchema.parse(data);

/** Every feature by category, in order (content/features.json). */
export function getFeatureGroups(): readonly FeatureGroup[] {
  return features.groups;
}
