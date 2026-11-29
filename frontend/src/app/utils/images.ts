// Responsive srcset for images served by Unsplash (they accept a `w=` width parameter).
// Returns undefined for any other URL so the plain `src` is used unchanged.
export function unsplashSrcSet(url?: string | null, widths: number[] = [480, 768, 1080, 1600]): string | undefined {
  if (!url || !/^https:\/\/images\.unsplash\.com\//.test(url) || !/[?&]w=\d+/.test(url)) return undefined;
  return widths.map((w) => `${url.replace(/([?&])w=\d+/, `$1w=${w}`)} ${w}w`).join(', ');
}
