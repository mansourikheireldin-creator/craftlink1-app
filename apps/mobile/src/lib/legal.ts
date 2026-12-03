import * as Sentry from '@sentry/react-native';
import * as WebBrowser from 'expo-web-browser';

import { apiUrl } from '@/lib/api';

/** Opens the privacy policy or terms of use (public pages on the API, Phase 12) in an in-app browser. */
export function openLegal(doc: 'privacy' | 'terms', lang = 'ar'): void {
  const url = apiUrl(`/legal/${doc}?lang=${lang}`);
  if (!url) return;
  WebBrowser.openBrowserAsync(url).catch((err: unknown) =>
    Sentry.captureException(err, { tags: { area: 'legal', action: 'open' } }),
  );
}
