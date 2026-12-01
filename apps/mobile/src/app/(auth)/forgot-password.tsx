import { useSignIn } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthTextField } from '@/components/auth/auth-text-field';
import { CodeStep } from '@/components/auth/code-step';
import { PrimaryButton } from '@/components/auth/primary-button';
import { errorFor, passwordProblem, toAuthError, type AuthError } from '@/lib/auth-errors';
import { looksLikePhone, toE164 } from '@/lib/phone';

const SCREEN = 'forgot-password';
const REQUIRED = 'هذا الحقل مطلوب.';

type Channel = 'email' | 'phone';
type Step = 'identifier' | 'code' | 'password';

/**
 * Clerk password-reset custom flow: identifier → reset code (email or SMS) → new password.
 * On success the session becomes active and the root layout's route guards take over.
 */
export default function ForgotPasswordScreen() {
  const { signIn, fetchStatus } = useSignIn();
  const params = useLocalSearchParams<{ identifier?: string }>();

  const [identifier, setIdentifier] = useState(params.identifier ?? '');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<Step>('identifier');
  const [channel, setChannel] = useState<Channel>('email');
  const [error, setError] = useState<AuthError | null>(null);

  // Same in-flight guard as sign-in: fetchStatus goes idle between chained Clerk calls.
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

  const fail = (err: unknown) => setError(toAuthError(err, SCREEN));

  const sendCode = (via: Channel) =>
    via === 'email' ? signIn.resetPasswordEmailCode.sendCode() : signIn.resetPasswordPhoneCode.sendCode();

  const handleRequest = () =>
    guarded(async () => {
      const value = identifier.trim();
      if (!value) return setError({ field: 'identifier', message: REQUIRED });
      setError(null);

      const isPhone = looksLikePhone(value);
      const { error: createError } = await signIn.create({ identifier: isPhone ? toE164(value) : value });
      if (createError) return fail(createError);

      const strategies = signIn.supportedFirstFactors.map((factor) => factor.strategy);
      const hasEmail = strategies.includes('reset_password_email_code');
      const hasPhone = strategies.includes('reset_password_phone_code');
      // Prefer the channel matching what the user typed, falling back to the other one.
      const preferred: Channel[] = isPhone ? ['phone', 'email'] : ['email', 'phone'];
      const via = preferred.find((c) => (c === 'email' ? hasEmail : hasPhone));
      if (!via) {
        Sentry.captureMessage('auth: no password-reset factor for account', { tags: { area: 'auth', screen: SCREEN } });
        return setError({ field: 'form', message: 'لا يمكن استعادة كلمة المرور لهذا الحساب. سجّل الدخول بطريقة أخرى.' });
      }

      const { error: sendError } = await sendCode(via);
      if (sendError) return fail(sendError);
      setChannel(via);
      setStep('code');
    });

  const handleVerify = (code: string) =>
    guarded(async () => {
      setError(null);
      const { error: verifyError } =
        channel === 'email'
          ? await signIn.resetPasswordEmailCode.verifyCode({ code })
          : await signIn.resetPasswordPhoneCode.verifyCode({ code });
      if (verifyError) return fail(verifyError);
      if (signIn.status === 'needs_new_password') setStep('password');
      else fail(new Error(`Unexpected status after reset code: ${signIn.status}`));
    });

  const handleResend = () =>
    guarded(async () => {
      setError(null);
      const { error: sendError } = await sendCode(channel);
      if (sendError) fail(sendError);
    });

  const handleSubmitPassword = () =>
    guarded(async () => {
      if (!password) return setError({ field: 'password', message: REQUIRED });
      const weak = passwordProblem(password);
      if (weak) return setError({ field: 'password', message: weak });
      setError(null);
      const reset = channel === 'email' ? signIn.resetPasswordEmailCode : signIn.resetPasswordPhoneCode;
      const { error: submitError } = await reset.submitPassword({ password, signOutOfOtherSessions: true });
      if (submitError) return fail(submitError);

      if (signIn.status === 'complete') {
        const { error: finalizeError } = await signIn.finalize({
          navigate: ({ session }) => {
            // The root layout's route guards take over once the session is active.
            if (session?.currentTask) {
              Sentry.captureMessage('auth: session has a pending task', { tags: { area: 'auth', screen: SCREEN } });
            }
          },
        });
        if (finalizeError) fail(finalizeError);
      } else {
        // Password changed, but the account still needs a second factor: sign in with the new one.
        await signIn.reset();
        router.replace('/sign-in');
      }
    });

  const startOver = async () => {
    await signIn.reset();
    setStep('identifier');
    setPassword('');
    setError(null);
  };

  const formError = errorFor(error, 'form');
  const formErrorText = formError ? (
    <Text
      accessibilityLiveRegion="polite"
      className="mt-2 text-center font-tajawal text-[13px] leading-[20px] text-danger">
      {formError}
    </Text>
  ) : null;

  if (step === 'code') {
    return (
      <AuthScreen
        title={channel === 'email' ? 'تحقق من بريدك' : 'تحقق من هاتفك'}
        subtitle={
          channel === 'email'
            ? 'أرسلنا رمز استعادة كلمة المرور إلى بريدك الإلكتروني'
            : 'أرسلنا رمز استعادة كلمة المرور في رسالة نصية إلى هاتفك'
        }>
        <CodeStep
          onVerify={handleVerify}
          onResend={handleResend}
          onBack={startOver}
          loading={busy}
          error={errorFor(error, 'code') ?? formError}
        />
      </AuthScreen>
    );
  }

  if (step === 'password') {
    return (
      <AuthScreen title="كلمة مرور جديدة" subtitle="اختر كلمة مرور جديدة لحسابك">
        <View className="mt-4 gap-[7px]">
          <AuthTextField
            icon={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
            placeholder="كلمة المرور الجديدة (8 أحرف على الأقل، حروف كبيرة وصغيرة ورقم)"
            value={password}
            onChangeText={setPassword}
            secure
            textContentType="newPassword"
            autoComplete="new-password"
            returnKeyType="done"
            onSubmitEditing={handleSubmitPassword}
            error={errorFor(error, 'password')}
          />
        </View>
        <View className="mt-[16px]">
          <PrimaryButton label="حفظ كلمة المرور" onPress={handleSubmitPassword} loading={busy} />
        </View>
        {formErrorText}
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="استعادة كلمة المرور" subtitle="أدخل بريدك أو رقم هاتفك لنرسل لك رمز الاستعادة">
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
          returnKeyType="send"
          onSubmitEditing={handleRequest}
          error={errorFor(error, 'identifier')}
        />
      </View>
      <View className="mt-[16px]">
        <PrimaryButton label="إرسال الرمز" onPress={handleRequest} loading={busy} />
      </View>
      {formErrorText}
      {/* Mount point for Clerk's bot-protection CAPTCHA (used on web; skipped on iOS/Android). */}
      <View nativeID="clerk-captcha" />
      <Pressable
        accessibilityRole="link"
        hitSlop={8}
        disabled={busy}
        onPress={() => router.back()}
        className="mt-[13px] self-center">
        <Text className="font-tajawal-bold text-[13px] leading-[22px] text-brand-teal">العودة لتسجيل الدخول</Text>
      </Pressable>
    </AuthScreen>
  );
}
