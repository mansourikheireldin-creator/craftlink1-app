import * as Sentry from '@sentry/react-native';

import { ApiRequestError, NetworkError } from '@/lib/api';

export const OFFLINE_MESSAGE = 'تعذّر الاتصال بالخادم. تحقّق من اتصالك بالإنترنت وحاول مرة أخرى.';
const SESSION_MESSAGE = 'انتهت جلستك. سجّل الدخول مرة أخرى.';
const GENERIC_MESSAGE = 'تعذّر حفظ بياناتك. حاول مرة أخرى.';

/** Arabic message for a failed onboarding request. Unexpected failures go to Sentry (no PII). */
export function describeSaveError(error: unknown, action: string): string {
  if (error instanceof NetworkError) return OFFLINE_MESSAGE;
  if (error instanceof ApiRequestError && error.status === 401) return SESSION_MESSAGE;
  if (!(error instanceof ApiRequestError) || error.status >= 500) {
    Sentry.captureException(error, { tags: { area: 'onboarding', action } });
  }
  return GENERIC_MESSAGE;
}
