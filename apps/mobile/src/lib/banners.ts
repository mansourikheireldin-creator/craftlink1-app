import { apiRequest } from '@/lib/api';

/** A banner showing now on the client home screen (managed in the admin panel, Phase 11). */
export type Banner = { id: string; imagePath: string; linkUrl: string | null };

/** The app is Arabic-only for now; banners for "all languages" are included by the server. */
export async function fetchBanners(token: string | null, lang = 'ar'): Promise<Banner[]> {
  return (await apiRequest<{ banners: Banner[] }>(`/api/banners?lang=${encodeURIComponent(lang)}`, { token })).banners;
}

/** How a banner link opens: an in-app screen ("/search?craft=plumber"), a web page, or nothing. */
export function bannerTarget(link: string | null): { kind: 'app'; path: string } | { kind: 'web'; url: string } | null {
  if (!link) return null;
  if (link.startsWith('/') && !link.startsWith('//')) return { kind: 'app', path: link };
  if (link.startsWith('https://')) return { kind: 'web', url: link };
  return null;
}
