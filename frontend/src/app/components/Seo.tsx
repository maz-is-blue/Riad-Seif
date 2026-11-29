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

export type PageMetaInput = {
  lang: Lang;
  title: string;
  description: string;
  siteName?: string;
  ogLocale: string;
  url: string;
  // Language alternates: [lang, url]
  alternates: Array<[string, string]>;
  image?: string;
  type?: string;
};

// Writes <title>, description, canonical, hreflang, Open Graph and Twitter tags into <head>.
export function applyPageMeta(meta: PageMetaInput) {
  const image = meta.image ?? `${SITE_URL}${OG_IMAGE_PATH}`;

  document.documentElement.lang = meta.lang;
  document.documentElement.dir = meta.lang === 'ar' ? 'rtl' : 'ltr';
  document.title = meta.title;

  setMeta('name', 'description', meta.description);
  setLink('canonical', meta.url);
  meta.alternates.forEach(([l, href]) => setLink('alternate', href, l));

  setMeta('property', 'og:type', meta.type ?? 'website');
  setMeta('property', 'og:site_name', meta.siteName ?? '');
  setMeta('property', 'og:title', meta.title);
  setMeta('property', 'og:description', meta.description);
  setMeta('property', 'og:url', meta.url);
  setMeta('property', 'og:image', image);
  setMeta('property', 'og:locale', meta.ogLocale);
  setMeta('property', 'og:locale:alternate', meta.lang === 'ar' ? 'en_US' : 'ar_AR');

  setMeta('name', 'twitter:card', 'summary_large_image');
  setMeta('name', 'twitter:title', meta.title);
  setMeta('name', 'twitter:description', meta.description);
  setMeta('name', 'twitter:image', image);
}

// Keeps the head tags in sync with the current page + language. `pagePath` is the route path
// without the language prefix. Dynamic pages (a single news item) manage their own tags.
export default function Seo({ content, lang, pagePath }: { content: any; lang: Lang; pagePath: string }) {
  useEffect(() => {
    if (pagePath.startsWith('/news/')) return;
    const meta = getPageMeta(content, lang, pagePath);
    applyPageMeta({
      lang,
      title: meta.title,
      description: meta.description,
      siteName: meta.siteName,
      ogLocale: meta.ogLocale,
      url: pageUrl(SITE_URL, BASE_PATH, lang, pagePath),
      alternates: [
        ...LANGS.map((l): [string, string] => [l, pageUrl(SITE_URL, BASE_PATH, l, pagePath)]),
        ['x-default', pageUrl(SITE_URL, BASE_PATH, 'ar', pagePath)],
      ],
    });
  }, [content, lang, pagePath]);

  return null;
}
