// Public origin of the production site, used for canonical / hreflang / Open Graph URLs.
// Set VITE_SITE_URL at build time (e.g. https://example.org) to override.
const FALLBACK_SITE_URL = 'https://maz-is-blue.github.io';

export const SITE_URL = ((import.meta as any).env?.VITE_SITE_URL || FALLBACK_SITE_URL).replace(/\/+$/, '');
// Vite base without trailing slash ('' when served from the domain root).
export const BASE_PATH = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/\/+$/, '');
export const OG_IMAGE_PATH = `${BASE_PATH}/og-image.png`;
