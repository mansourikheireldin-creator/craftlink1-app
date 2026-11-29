import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** localhost, or a private LAN address (10/8, 172.16/12, 192.168/16). */
function isLocalHost(host: string): boolean {
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') return true;
  const parts = host.split('.').map(Number);
  if (parts.length !== 4 || parts.some((p) => !Number.isInteger(p) || p < 0 || p > 255)) {
    return false;
  }
  const [a, b] = parts;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

/**
 * Points a local API URL at the machine the app is being served from right now.
 *
 * A LAN IP written into .env goes stale whenever the network hands the PC a new address, and
 * then every API call fails with a network error. In development the dev server's own host is
 * always current, so a local URL keeps its protocol, port and path but takes that host.
 * Public URLs (staging, production) are never rewritten.
 */
export function resolveApiUrl(envUrl: string | undefined, devHost: string | null): string | undefined {
  const trimmed = envUrl?.trim().replace(/\/+$/, '');
  if (!trimmed || !devHost) return trimmed || undefined;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return trimmed;
  }
  if (!isLocalHost(url.hostname)) return trimmed;

  url.hostname = devHost;
  return url.toString().replace(/\/+$/, '');
}

/** The host of the running dev server, or null outside development. */
export function currentDevHost(): string | null {
  if (!__DEV__) return null;
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' ? window.location.hostname || null : null;
  }
  // "192.168.1.20:8081" on a LAN, or a tunnel host; only a local address is safe to reuse.
  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  return host && isLocalHost(host) ? host : null;
}
