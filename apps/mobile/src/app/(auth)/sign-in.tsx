import { useClerk, useSignIn } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthTextField } from '@/components/auth/auth-text-field';
import { CodeStep } from '@/components/auth/code-step';
import { PrimaryButton } from '@/components/auth/primary-button';
import { SocialAuthSection } from '@/components/auth/social-auth-section';
import { clerkErrorCode, errorFor, toAuthError, type AuthError } from '@/lib/auth-errors';
import { activateExistingSession } from '@/lib/auth-session';
import { looksLikePhone, toE164 } from '@/lib/phone';

const SCREEN = 'sign-in';
const REQUIRED = 'هذا الحقل مطلوب.';

type SecondFactor = 'email_code' | 'phone_code' | 'totp';

const SECOND_FACTOR_COPY: Record<SecondFactor, { title: string; subtitle: string }> = {
  email_code: { title: 'تحقق من بريدك', subtitle: 'أرسلنا رمز تحقق إلى بريدك الإلكتروني' },
  phone_code: { title: 'تحقق من هاتفك', subtitle: 'أرسلنا رمز تحقق في رسالة نصية إلى هاتفك' },
  totp: { title: 'التحقق بخطوتين', subtitle: 'أدخل الرمز من تطبيق المصادقة' },
};

export default function SignInScreen() {
  const { signIn, fetchStatus } = useSignIn();
  const clerk = useClerk();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<AuthError | null>(null);
  const [secondFactor, setSecondFactor] = useState<SecondFactor | null>(null);

  // fetchStatus drops back to idle between the Clerk calls of one submission
  // (attempt → finalize / send code), so it can't guard a whole operation.
  // The ref blocks re-entry synchronously; the state drives the UI.
  const inFlight = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const busy = submitting || fetchStatus === 'fetching';

  const guarded = async (operation: () => Promise<unknown>) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    try {
      await operation();
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  };

  const fail = async (err: unknown) => {
    // Already signed in on this device (e.g. Google finished elsewhere): continue with that session.
    if (clerkErrorCode(err) === 'session_exists' && (await activateExistingSession(clerk, SCREEN))) return;
    setError(toAuthError(err, SCREEN));
  };

  const finish = async () => {
    const { error: finalizeError } = await signIn.finalize({
      navigate: ({ session }) => {
        // The root layout's route guards take over once the session is active.
        if (session?.currentTask) {
          // Session tasks (forced MFA setup, org selection) aren't enabled for this app yet.
          Sentry.captureMessage('auth: session has a pending task', { tags: { area: 'auth', screen: SCREEN } });
        }
      },
    });
    if (finalizeError) fail(finalizeError);
  };

  /** Second factor (MFA) or new-device verification: pick a factor and send its code. */
  const startSecondFactor = async () => {
    const strategies = signIn.supportedSecondFactors.map((factor) => factor.strategy);
    const factor = (['email_code', 'phone_code', 'totp'] as const).find((s) => strategies.includes(s));
    if (!factor) {
      fail(new Error(`Unsupported second factors: ${strategies.join(',')}`));
      return;
    }
    if (factor === 'email_code') {
      const { error: sendError } = await signIn.mfa.sendEmailCode();
      if (sendError) return fail(sendError);
    } else if (factor === 'phone_code') {
      const { error: sendError } = await signIn.mfa.sendPhoneCode();
      if (sendError) return fail(sendError);
    }
    setSecondFactor(factor);
  };

  const handleSignIn = () =>
    guarded(async () => {
      const value = identifier.trim();
      if (!value) return setError({ field: 'identifier', message: REQUIRED });
      if (!password) return setError({ field: 'password', message: REQUIRED });
      setError(null);
      const { error: signInError } = await signIn.password({
        identifier: looksLikePhone(value) ? toE164(value) : value,
        password,
      });
      if (signInError) return fail(signInError);

      if (signIn.status === 'complete') await finish();
      else if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
        await startSecondFactor();
      } else {
        fail(new Error(`Unhandled sign-in status: ${signIn.status}`));
      }
    });

  const handleVerify = (code: string) =>
    guarded(async () => {
      setError(null);
      const verify =
        secondFactor === 'email_code'
          ? signIn.mfa.verifyEmailCode({ code })
          : secondFactor === 'phone_code'
            ? signIn.mfa.verifyPhoneCode({ code })
            : signIn.mfa.verifyTOTP({ code });
      const { error: verifyError } = await verify;
      if (verifyError) return fail(verifyError);
      if (signIn.status === 'complete') await finish();
    });

  const handleResend = async () => {
    setError(null);
    const { error: sendError } =
      secondFactor === 'email_code' ? await signIn.mfa.sendEmailCode() : await signIn.mfa.sendPhoneCode();
    if (sendError) fail(sendError);
  };

  const startOver = async () => {
    await signIn.reset();
    setSecondFactor(null);
    setPassword('');
    setError(null);
  };

  if (secondFactor) {
    const copy = SECOND_FACTOR_COPY[secondFactor];
    return (
      <AuthScreen title={copy.title} subtitle={copy.subtitle}>
        <CodeStep
          onVerify={handleVerify}
          onResend={secondFactor === 'totp' ? undefined : handleResend}
          onBack={startOver}
          backLabel="العودة لتسجيل الدخول"
          loading={busy}
          error={errorFor(error, 'code') ?? errorFor(error, 'form')}
        />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="تسجيل الدخول" subtitle="مرحباً بعودتك مجددا">
      <View className="mt-4 gap-[7px]">
        <AuthTextField
          icon={{ ios: 'envelope.fill', android: 'mail', web: 'mail' }}
          placeholder="البريد الإلكتروني أو رقم الهاتف"
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="username"
          autoComplete="username"
          returnKeyType="next"
          error={errorFor(error, 'identifier')}
        />
        <AuthTextField
          icon={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
          placeholder="كلمة المرور"
          value={password}
          onChangeText={setPassword}
          secure
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="done"
          onSubmitEditing={handleSignIn}
          error={errorFor(error, 'password')}
        />
      </View>

      <Pressable
        accessibilityRole="link"
        hitSlop={8}
        disabled={busy}
        onPress={() => router.push({ pathname: '/forgot-password', params: { identifier: identifier.trim() } })}
        className="mt-[9px] self-center">
        <Text className="font-tajawal-bold text-[13px] leading-[22px] text-brand-teal">نسيت كلمة المرور؟</Text>
      </Pressable>

      <View className="mt-[11px]">
        <PrimaryButton
          label="تسجيل الدخول"
          onPress={handleSignIn}
          loading={busy}
        />
      </View>

      {errorFor(error, 'form') ? (
        <Text
          accessibilityLiveRegion="polite"
          className="mt-2 text-center font-tajawal text-[13px] leading-[20px] text-danger">
          {errorFor(error, 'form')}
        </Text>
      ) : null}

      <SocialAuthSection
        screen={SCREEN}
        disabled={busy}
        onError={(message) => setError(message ? { field: 'form', message } : null)}
      />

      <Text className="mt-[13px] text-center font-tajawal text-[13px] leading-[24px] text-ink">
        ليس لديك حساب؟{'   '}
        <Text
          accessibilityRole="link"
          onPress={() => router.replace('/sign-up')}
          className="font-tajawal-bold text-brand-orange">
          إنشاء حساب
        </Text>
      </Text>
    </AuthScreen>
  );
}
