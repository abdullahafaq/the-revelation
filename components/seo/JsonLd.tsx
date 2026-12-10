import { safeJsonLd } from '@/lib/seo/json-ld';

interface JsonLdProps {
  data: unknown;
}

/** Renders a JSON-LD script block built from content (never user data). */
export function JsonLd({ data }: JsonLdProps) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD built from our own content, with `<` escaped (D-076).
      dangerouslySetInnerHTML={{ __html: safeJsonLd(data) }}
    />
  );
}
