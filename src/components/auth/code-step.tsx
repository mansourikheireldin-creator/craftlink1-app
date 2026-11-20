import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { AuthTextField } from '@/components/auth/auth-text-field';
import { PrimaryButton } from '@/components/auth/primary-button';

/**
 * One-time-code entry: field, verify button, resend and "change details" links.
 * Rendered inside <AuthScreen>, which carries the step's title and subtitle.
 */
export function CodeStep({
  onVerify,
  onResend,
  onBack,
  loading,
  error,
  backLabel = 'تغيير البيانات',
}: {
  onVerify: (code: string) => void;
  /** Omit for factors without a resend (authenticator apps). */
  onResend?: () => void;
  onBack: () => void;
  loading: boolean;
  error?: string;
  backLabel?: string;
}) {
  const [code, setCode] = useState('');
  const submit = () => onVerify(code.trim());

  return (
    <View className="mt-4 gap-[11px]">
      <AuthTextField
        icon={{ ios: 'number', android: 'pin', web: 'pin' }}
        placeholder="رمز التحقق"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={8}
        returnKeyType="done"
        onSubmitEditing={submit}
        error={error}
        autoFocus
      />

      <PrimaryButton
        label="تحقق"
        onPress={submit}
        loading={loading}
        disabled={code.trim().length < 6}
      />

      <View className="flex-row-reverse justify-between px-1">
        {onResend ? (
          <Pressable accessibilityRole="button" hitSlop={8} disabled={loading} onPress={onResend}>
            <Text className="font-tajawal-bold text-[13px] leading-[22px] text-brand-teal">
              إعادة إرسال الرمز
            </Text>
          </Pressable>
        ) : (
          <View />
        )}
        <Pressable accessibilityRole="button" hitSlop={8} disabled={loading} onPress={onBack}>
          <Text className="font-tajawal-medium text-[13px] leading-[22px] text-muted">
            {backLabel}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
