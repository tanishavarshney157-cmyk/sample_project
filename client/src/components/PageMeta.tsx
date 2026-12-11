import { useEffect } from 'react';

export function PageMeta({
  title,
  description,
  canonicalPath,
  ogImage = '/images/products/solitaire-ring.png',
  ogType = 'website',
  noIndex = false,
  jsonLd,
}: {
  title: string;
  description?: string;
  canonicalPath?: string;
  ogImage?: string;
  ogType?: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown>;
}) {
  useEffect(() => {
    const fullTitle = title.includes('VASTA') ? title : `${title} | VASTA Luxury Jewellery`;
    document.title = fullTitle;

    const setMeta = (attr: 'name' | 'property', key: string, value: string) => {
      let tag = document.querySelector(`meta[${attr}="${key}"]`);
      if (!tag) {
        tag = document.createElement('meta');
        tag.setAttribute(attr, key);
        document.head.appendChild(tag);
      }
      tag.setAttribute('content', value);
    };

    const resolvedDescription =
      description ||
      'Discover VASTA — luxury gold and diamond jewellery for men and women, crafted for timeless elegance.';

    setMeta('name', 'description', resolvedDescription);
    setMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    const origin = window.location.origin;
    const canonicalUrl = canonicalPath
      ? `${origin}${canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`}`
      : `${origin}${window.location.pathname}`;

    let link = document.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement('link');
      link.setAttribute('rel', 'canonical');
      document.head.appendChild(link);
    }
    link.setAttribute('href', canonicalUrl);

    const absoluteImage = ogImage.startsWith('http') ? ogImage : `${origin}${ogImage}`;

    setMeta('property', 'og:site_name', 'VASTA Luxury Jewellery');
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', resolvedDescription);
    setMeta('property', 'og:type', ogType);
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:image', absoluteImage);
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', resolvedDescription);
    setMeta('name', 'twitter:image', absoluteImage);

    const scriptId = 'vasta-jsonld';
    const existingScript = document.getElementById(scriptId);
    if (existingScript) existingScript.remove();

    if (jsonLd) {
      const script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [title, description, canonicalPath, ogImage, ogType, noIndex, jsonLd]);

  return null;
}
