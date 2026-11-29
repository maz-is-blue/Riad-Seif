// Post-build step: write a static copy of index.html for every /<lang>/<page> route with that
// page's <title>, meta description, canonical, hreflang and Open Graph / Twitter tags in the HTML.
// Crawlers and link-preview bots (WhatsApp, Facebook, X) do not run JavaScript, so the tags have to
// be in the served HTML. The SPA still takes over in the browser (and <Seo /> keeps tags in sync).
//
// Text comes from the bundled site content via src/app/seo/pageMeta.ts (no text is written here).
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');

const repoName = process.env.GITHUB_REPOSITORY?.split('/')[1];
const basePath = process.env.GITHUB_ACTIONS === 'true' && repoName ? `/${repoName}` : '';
const siteUrl = (process.env.VITE_SITE_URL || 'https://maz-is-blue.github.io').replace(/\/+$/, '');

// Bundle the TS sources we need into a temporary ES module.
const tmp = join(root, 'node_modules', '.cache', 'route-pages');
mkdirSync(tmp, { recursive: true });
const entry = join(tmp, 'entry.ts');
writeFileSync(
  entry,
  `export { content } from ${JSON.stringify(join(root, 'src/app/utils/content.ts'))};\n` +
    `export * from ${JSON.stringify(join(root, 'src/app/seo/pageMeta.ts'))};\n`,
);
const out = join(tmp, 'bundle.mjs');
await build({ entryPoints: [entry], outfile: out, bundle: true, format: 'esm', platform: 'node', logLevel: 'silent' });
const { content, getPageMeta, pageUrl, LANGS, PAGE_PATHS } = await import(pathToFileURL(out).href);

const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const template = readFileSync(join(dist, 'index.html'), 'utf-8');
const image = `${siteUrl}${basePath}/og-image.png`;

function render(lang, pagePath) {
  const meta = getPageMeta(content, lang, pagePath);
  const url = pageUrl(siteUrl, basePath, lang, pagePath);
  const tags = [
    meta.description && `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${esc(url)}" />`,
    ...LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${esc(pageUrl(siteUrl, basePath, l, pagePath))}" />`),
    `<link rel="alternate" hreflang="x-default" href="${esc(pageUrl(siteUrl, basePath, 'ar', pagePath))}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(meta.siteName)}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    meta.description && `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta property="og:image" content="${esc(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:locale" content="${meta.ogLocale}" />`,
    `<meta property="og:locale:alternate" content="${lang === 'ar' ? 'en_US' : 'ar_AR'}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    meta.description && `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${esc(image)}" />`,
  ].filter(Boolean);

  return template
    .replace(/<html lang="[^"]*"[^>]*>/, `<html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}">`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(meta.title)}</title>\n    ${tags.join('\n    ')}`);
}

let count = 0;
for (const lang of LANGS) {
  for (const pagePath of PAGE_PATHS) {
    const dir = join(dist, lang, pagePath);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), render(lang, pagePath));
    count += 1;
  }
}

// Old root: keep the SPA entry (it redirects to /ar) but point search engines at the Arabic home.
const rootUrl = pageUrl(siteUrl, basePath, 'ar', '');
writeFileSync(
  join(dist, 'index.html'),
  template.replace(/<title>[\s\S]*?<\/title>/, (m) => `${m}\n    <link rel="canonical" href="${esc(rootUrl)}" />`),
);

rmSync(tmp, { recursive: true, force: true });
console.log(`generate-route-pages: wrote ${count} route pages (+ root canonical) for ${siteUrl}${basePath}`);
