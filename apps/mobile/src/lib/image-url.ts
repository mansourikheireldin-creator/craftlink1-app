import { PixelRatio } from 'react-native';

/**
 * ImageKit URLs for photos stored as a path in Postgres (e.g. "/craftsmen/<id>/photo.jpg").
 * The endpoint is public; transformations size the image to the layout at the screen's density.
 */
const ENDPOINT = process.env.EXPO_PUBLIC_IMAGEKIT_URL_ENDPOINT?.trim().replace(/\/+$/, '');

/** A sized, auto-format, auto-focus URL for a stored path, or null when there's no photo. */
export function imageUrl(path: string | null | undefined, width: number, height: number): string | null {
  if (!path || !ENDPOINT) return null;
  const scale = Math.min(PixelRatio.get(), 3);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const safePath = path.startsWith('/') ? path : `/${path}`;
  return `${ENDPOINT}${encodeURI(safePath)}?tr=w-${w},h-${h},fo-auto,q-80`;
}
