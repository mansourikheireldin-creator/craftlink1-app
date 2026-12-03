import { useClerk, useSignUp } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { AuthScreen } from '@/components/auth/auth-screen';
import { AuthTextField } from '@/components/auth/auth-text-field';
import { CodeStep } from '@/components/auth/code-step';
import { PrimaryButton } from '@/components/auth/primary-button';
import { SocialAuthSection } from '@/components/auth/social-auth-section';
import { clerkErrorCode, errorFor, PASSWORD_HINT, passwordProblem, toAuthError, type AuthError } from '@/lib/auth-errors';
import { activateExistingSession } from '@/lib/auth-session';
import { openLegal } from '@/lib/legal';
import { toE164 } from '@/lib/phone';

const SCREEN = 'sign-up';
const REQUIRED = 'هذا الحقل مطلوب.';

/**
 * Phone numbers: Clerk rejects Algerian (+213) numbers outright until Clerk support enables SMS
 * Tier E for the instance — even unverified. Until then the phone is optional, unverified, and
 * kept in `unsafeMetadata.phone` (E.164) instead of Clerk's phone field; sync it to the users
 * table from the Clerk webhook. Once Algeria is enabled, send it as `phoneNumber` and add an SMS
 * verification step (`signUp.verifications.sendPhoneCode` / `verifyPhoneCode`).
 */
export default function SignUpScreen() {
  const { signUp, fetchStatus } = useSignUp();
  const clerk = useClerk();

  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [verifyingEmail, setVerifyingEmail] = useState(false);
  const [error, setError] = useState<AuthError | null>(null);

  // fetchStatus drops back to idle between the Clerk calls of one submission
  // (create → send code / finalize), so it can't guard a whole operation.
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
    const { error: finalizeError } = await signUp.finalize({
      navigate: ({ session }) => {
        // The root layout's route guards take over once the session is active.
        if (session?.currentTask) {
          Sentry.captureMessage('auth: session has a pending task', {
            tags: { area: 'auth', screen: SCREEN },
          });
        }
      },
    });
    if (finalizeError) fail(finalizeError);
  };

  /** Email code if the address is still unverified, otherwise straight to the session. */
  const continueSignUp = async () => {
    if (signUp.status === 'complete') return finish();

    if (signUp.unverifiedFields.includes('email_address')) {
      const { error: sendError } = await signUp.verifications.sendEmailCode();
      if (sendError) return fail(sendError);
      setVerifyingEmail(true);
      return;
    }
    fail(new Error(`Sign-up stuck: missing ${signUp.missingFields.join(',') || 'nothing'}`));
  };

  const handleSignUp = () =>
    guarded(async () => {
      if (!email.trim()) return setError({ field: 'emailAddress', message: REQUIRED });
      if (!password) return setError({ field: 'password', message: REQUIRED });
      const weak = passwordProblem(password);
      if (weak) return setError({ field: 'password', message: weak });
      const phoneE164 = phone.trim() ? toE164(phone) : undefined;
      if (phoneE164 && !/^\+\d{8,15}$/.test(phoneE164)) {
        return setError({ field: 'phoneNumber', message: 'رقم الهاتف غير صالح.' });
      }
      setError(null);

      const { error: createError } = await signUp.create({
        emailAddress: email.trim(),
        password,
        unsafeMetadata: phoneE164 ? { phone: phoneE164 } : undefined,
      });
      if (createError) return fail(createError);
      await continueSignUp();
    });

  const handleVerify = (code: string) =>
    guarded(async () => {
      setError(null);
      const { error: verifyError } = await signUp.verifications.verifyEmailCode({ code });
      if (verifyError) return fail(verifyError);
      await continueSignUp();
    });

  const handleResend = async () => {
    setError(null);
    const { error: sendError } = await signUp.verifications.sendEmailCode();
    if (sendError) fail(sendError);
  };

  const startOver = async () => {
    await signUp.reset();
    setVerifyingEmail(false);
    setError(null);
  };

  if (verifyingEmail) {
    return (
      <AuthScreen title="تحقق من بريدك" subtitle="أرسلنا رمز تحقق إلى بريدك الإلكتروني">
        <CodeStep
          onVerify={handleVerify}
          onResend={handleResend}
          onBack={startOver}
          loading={busy}
          error={errorFor(error, 'code') ?? errorFor(error, 'form')}
        />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="إنشاء حساب" subtitle="منصة محلية تربطك بأفضل الحرفيين">
      <View className="mt-4 gap-[7px]">
        <AuthTextField
          icon={{ ios: 'envelope.fill', android: 'mail', web: 'mail' }}
          placeholder="البريد الإلكتروني"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          returnKeyType="next"
          error={errorFor(error, 'emailAddress') ?? errorFor(error, 'identifier')}
        />
        <AuthTextField
          icon={{ ios: 'phone.fill', android: 'call', web: 'call' }}
          placeholder="رقم الهاتف (اختياري)"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          returnKeyType="next"
          error={errorFor(error, 'phoneNumber')}
        />
        <AuthTextField
          icon={{ ios: 'lock.fill', android: 'lock', web: 'lock' }}
          placeholder={PASSWORD_HINT}
          value={password}
          onChangeText={setPassword}
          secure
          textContentType="newPassword"
          autoComplete="new-password"
          returnKeyType="done"
          onSubmitEditing={handleSignUp}
          error={errorFor(error, 'password')}
        />
      </View>

      <View className="mt-[16px]">
        <PrimaryButton label="إنشاء حساب" onPress={handleSignUp} loading={busy} />
      </View>

      <Text className="mt-2 text-center font-tajawal text-[12.5px] leading-[20px] text-ink/70">
        بإنشاء حساب فإنك توافق على{' '}
        <Text accessibilityRole="link" onPress={() => openLegal('terms')} className="font-tajawal-bold text-brand-orange">
          شروط الاستخدام
        </Text>{' '}
        و
        <Text accessibilityRole="link" onPress={() => openLegal('privacy')} className="font-tajawal-bold text-brand-orange">
          سياسة الخصوصية
        </Text>
      </Text>

      {errorFor(error, 'form') ? (
        <Text
          accessibilityLiveRegion="polite"
          className="mt-2 text-center font-tajawal text-[13px] leading-[20px] text-danger">
          {errorFor(error, 'form')}
        </Text>
      ) : null}

      {/* Mount point for Clerk's bot-protection CAPTCHA (used on web; skipped on iOS/Android). */}
      <View nativeID="clerk-captcha" />

      <SocialAuthSection
        screen={SCREEN}
        disabled={busy}
        onError={(message) => setError(message ? { field: 'form', message } : null)}
      />

      <Text className="mt-[13px] text-center font-tajawal text-[13px] leading-[24px] text-ink">
        لديك حساب؟{'   '}
        <Text
          accessibilityRole="link"
          onPress={() => router.replace('/sign-in')}
          className="font-tajawal-bold text-brand-orange">
          تسجيل الدخول
        </Text>
      </Text>
    </AuthScreen>
  );
}
