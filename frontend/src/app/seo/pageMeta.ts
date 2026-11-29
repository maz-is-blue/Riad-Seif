// Per-page <title>, meta description and Open Graph data.
// Everything is derived from text that already exists in the site content for that page and
// language; nothing is invented here. Used at runtime (Seo component, with live CMS content) and
// at build time (scripts/generate-route-pages.mjs, with the bundled content).

export type Lang = 'ar' | 'en';

export const LANGS: Lang[] = ['ar', 'en'];

// Route paths without the language prefix. '' is the home page.
export const PAGE_PATHS = ['', '/about', '/founder', '/jumana-seif', '/center', '/forum', '/publications', '/contact', '/join-us', '/terms'];

const SITE_NAME: Record<Lang, string> = {
  ar: 'مؤسسة رياض سيف لحقوق الإنسان',
  en: 'Riad Seif Foundation for Human Rights',
};

const LOCALE: Record<Lang, string> = { ar: 'ar_AR', en: 'en_US' };

export function plainText(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

// Shorten to a snippet suited to a meta description: end at a sentence boundary when possible,
// otherwise at a word boundary.
export function snippet(input: unknown, max = 155): string {
  const text = plainText(input);
  if (text.length <= max) return text;
  const window = text.slice(0, max);
  const sentenceEnd = Math.max(window.lastIndexOf('. '), window.lastIndexOf('۔ '), window.lastIndexOf('؟ '), window.lastIndexOf('! '));
  if (sentenceEnd > max * 0.5) return window.slice(0, sentenceEnd + 1).trim();
  const wordEnd = window.lastIndexOf(' ');
  return `${window.slice(0, wordEnd > 0 ? wordEnd : max).replace(/[\s,،;:\-–—]+$/, '')}…`;
}

const first = (...values: unknown[]) => {
  for (const v of values) {
    const t = plainText(v);
    if (t) return t;
  }
  return '';
};

export interface PageMeta {
  title: string;
  description: string;
  ogLocale: string;
  siteName: string;
}

export function getPageMeta(content: any, lang: Lang, pagePath: string): PageMeta {
  const t = content?.[lang] ?? {};
  const siteName = SITE_NAME[lang];
  let heading = '';
  let description = '';

  switch (pagePath) {
    case '':
      heading = first(`${t.hero?.titleStart ?? ''} ${t.hero?.titleEnd ?? ''}`, t.nav?.home);
      description = first(t.hero?.description);
      break;
    case '/about':
      heading = first(t.about?.title, t.nav?.about);
      description = first(t.about?.whoWeAre?.text, t.about?.ourStory?.text);
      break;
    case '/founder':
      heading = first(t.founder?.title, t.nav?.founder);
      description = first(t.founder?.sections?.[0]?.text);
      break;
    case '/jumana-seif':
      heading = first(`${t.jumana?.hero?.name ?? ''} - ${t.jumana?.hero?.role ?? ''}`, t.jumana?.hero?.name);
      description = first(t.jumana?.intro?.lead);
      break;
    case '/center':
      heading = first(t.center?.title, t.nav?.center);
      description = first(t.center?.intro?.text);
      break;
    case '/forum':
      heading = first(t.forum?.title, t.nav?.forum);
      description = first(t.forum?.subtitle, t.forum?.history?.text);
      break;
    case '/publications':
      heading = first(t.publications?.title, t.nav?.publications);
      description = first(t.publications?.approach?.text);
      break;
    case '/contact':
      heading = first(t.contact?.title, t.nav?.contact);
      description = first(t.contact?.intro);
      break;
    case '/join-us':
      heading = first(t.joinUs?.title);
      description = first(t.joinUs?.intro);
      break;
    case '/terms':
      heading = first(t.topBar?.terms);
      description = '';
      break;
    default:
      heading = '';
  }

  const title = heading ? `${heading} | ${siteName}` : siteName;
  return {
    title,
    description: snippet(description),
    ogLocale: LOCALE[lang],
    siteName,
  };
}

// Absolute URL helpers. `siteUrl` has no trailing slash; `basePath` is the Vite base without trailing slash.
export function pageUrl(siteUrl: string, basePath: string, lang: Lang, pagePath: string): string {
  const path = `${basePath}/${lang}${pagePath}`;
  return `${siteUrl}${path}/`.replace(/([^:])\/\//g, '$1/');
}
