import type { Metadata } from 'next';
import { FeaturesDoc } from '@/components/features/FeaturesDoc';
import { copy } from '@/lib/content/copy';
import { getFeatureGroups } from '@/lib/content/features';
import { pageMetadata } from '@/lib/seo/metadata';

export const metadata: Metadata = pageMetadata({
  title: copy('features.metaTitle'),
  description: copy('features.metaDescription'),
  path: '/features',
});

export default function FeaturesPage() {
  return (
    <FeaturesDoc
      eyebrow={copy('features.eyebrow')}
      title={copy('features.title')}
      lead={copy('features.lead')}
      railLabel={copy('features.railAria')}
      groups={getFeatureGroups()}
    />
  );
}
