import { useSSO } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { SocialAuthButton, type Provider } from '@/components/auth/social-auth-button';
import { toAuthError } from '@/lib/auth-errors';

const STRATEGY = { google: 'oauth_google', apple: 'oauth_apple' } as const;
const PROTECT_CHECK_BLOCKED =
  'تعذّر التحقق من طلب إنشاء الحساب عبر Google. إذا كنت تستخدم VPN فأوقفه وحاول مجدداً، أو أنشئ حسابك بالبريد الإلكتروني.';
const SECOND_FACTOR_UNSUPPORTED =
  'هذا الحساب يتطلب التحقق بخطوتين، وهو غير متاح بعد عند الدخول عبر Google أو Apple. سجّل الدخول بالبريد الإلكتروني وكلمة المرور.';

/**
 * "أو" divider plus the Apple / Google buttons, driven by Clerk's browser SSO (`useSSO`).
 * Works in Expo Go, development builds and on web. A provider must be enabled under
 * Clerk Dashboard → User & authentication → SSO connections, or its button errors.
 */
export function SocialAuthSection({
  screen,
  disabled = false,
  onError,
}: {
  /** Used as error-report context. */
  screen: string;
  disabled?: boolean;
  onError: (message: string | null) => void;
}) {
  const { startSSOFlow } = useSSO();
  const [busy, setBusy] = useState<Provider | null>(null);

  const signInWith = async (provider: Provider) => {
    onError(null);
    setBusy(provider);
    try {
      const { createdSessionId, setActive, signIn, signUp } = await startSSOFlow({
        strategy: STRATEGY[provider],
      });
      if (createdSessionId && setActive) {
        // Route guards in the root layout move the user into the app once the session is active.
        await setActive({ session: createdSessionId });
      } else if (signIn?.status === 'needs_second_factor' || signIn?.status === 'needs_client_trust') {
        // The account has MFA (or this is a new device needing verification). The second-factor
        // step isn't wired for SSO yet, so say so instead of treating it as a cancelled browser.
        Sentry.captureMessage(`auth: SSO sign-in needs ${signIn.status}`, {
          tags: { area: 'auth', screen: `${screen}:sso_${provider}` },
        });
        onError(SECOND_FACTOR_UNSUPPORTED);
      } else if (
        signUp?.status === 'missing_requirements' &&
        signUp.missingFields.includes('protect_check')
      ) {
        // Clerk's "Challenge suspicious sign-ups" bot check flagged this sign-up. For OAuth it
        // must run on a web SSO callback page (<HandleSSOCallback />), which this flow (and
        // native apps) can't show. Say what happened instead of a generic error.
        Sentry.captureMessage('auth: SSO sign-up blocked by protect_check', {
          tags: { area: 'auth', screen: `${screen}:sso_${provider}` },
        });
        onError(PROTECT_CHECK_BLOCKED);
      } else if (signUp?.status === 'missing_requirements') {
        // The instance requires a field the provider doesn't supply. Nothing is required beyond
        // what Google/Apple provide today, so this means the Clerk settings changed.
        onError(
          toAuthError(
            new Error(`SSO sign-up missing: ${signUp.missingFields.join(',')}`),
            `${screen}:sso_${provider}`,
          ).message,
        );
      }
      // No session and nothing missing: the user closed the browser. Not an error.
    } catch (error) {
      onError(toAuthError(error, `${screen}:sso_${provider}`).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <View className="mt-[12px] flex-row items-center px-[3px]">
        <View className="h-px flex-1 bg-divider" />
        <Text className="mx-[12px] font-tajawal-medium text-[16px] leading-[22px] text-ink">
          أو
        </Text>
        <View className="h-px flex-1 bg-divider" />
      </View>

      <View className="mt-[4px] flex-row-reverse justify-center gap-[23px]">
        <SocialAuthButton
          provider="apple"
          loading={busy === 'apple'}
          disabled={disabled || (busy !== null && busy !== 'apple')}
          onPress={() => signInWith('apple')}
        />
        <SocialAuthButton
          provider="google"
          loading={busy === 'google'}
          disabled={disabled || (busy !== null && busy !== 'google')}
          onPress={() => signInWith('google')}
        />
      </View>
    </>
  );
}
