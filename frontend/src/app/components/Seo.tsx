import { useEffect } from 'react';
import { LANGS, getPageMeta, pageUrl, type Lang } from '../seo/pageMeta';
import { BASE_PATH, OG_IMAGE_PATH, SITE_URL } from '../seo/site';

function setMeta(attr: 'name' | 'property', key: string, value: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!value) {
    el?.remove();
    return;
  }
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

function setLink(rel: string, href: string, hreflang?: string) {
  const selector = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`;
  let el = document.head.querySelector<HTMLLinkElement>(selector);
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    if (hreflang) el.setAttribute('hreflang', hreflang);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

// Keeps <title>, description, canonical, hreflang, Open Graph and Twitter tags in sync with the
// current page + language. `pagePath` is the route path without the language prefix.
export default function Seo({ content, lang, pagePath }: { content: any; lang: Lang; pagePath: string }) {
  useEffect(() => {
    const meta = getPageMeta(content, lang, pagePath);
    const url = pageUrl(SITE_URL, BASE_PATH, lang, pagePath);
    const image = `${SITE_URL}${OG_IMAGE_PATH}`;

    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = meta.title;

    setMeta('name', 'description', meta.description);
    setLink('canonical', url);
    LANGS.forEach((l) => setLink('alternate', pageUrl(SITE_URL, BASE_PATH, l, pagePath), l));
    setLink('alternate', pageUrl(SITE_URL, BASE_PATH, 'ar', pagePath), 'x-default');

    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:site_name', meta.siteName);
    setMeta('property', 'og:title', meta.title);
    setMeta('property', 'og:description', meta.description);
    setMeta('property', 'og:url', url);
    setMeta('property', 'og:image', image);
    setMeta('property', 'og:image:width', '1200');
    setMeta('property', 'og:image:height', '630');
    setMeta('property', 'og:locale', meta.ogLocale);
    setMeta('property', 'og:locale:alternate', lang === 'ar' ? 'en_US' : 'ar_AR');

    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', meta.title);
    setMeta('name', 'twitter:description', meta.description);
    setMeta('name', 'twitter:image', image);
  }, [content, lang, pagePath]);

  return null;
}
