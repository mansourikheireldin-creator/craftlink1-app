import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { colors } from '@/constants/colors';
import { unregisterPush } from '@/lib/notifications';

const FAILED = 'تعذّر تسجيل الخروج. حاول مرة أخرى.';

/** Ends the Clerk session; the root layout's route guards then return the user to sign-in. */
export function SignOutButton() {
  const { signOut, getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePress = async () => {
    setError(null);
    setBusy(true);
    try {
      // Stop this device getting the account's notifications before the session ends.
      await unregisterPush(await getToken());
      await signOut();
    } catch (err) {
      Sentry.captureException(err, { tags: { area: 'auth', screen: 'sign-out' } });
      setError(FAILED);
      setBusy(false);
    }
  };

  return (
    <View className="items-center">
      <Pressable
        onPress={handlePress}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel="تسجيل الخروج"
        className="h-[41px] min-w-[160px] items-center justify-center rounded-[16px] border border-brand-teal px-6 active:opacity-70">
        {busy ? (
          <ActivityIndicator color={colors.brand.teal} />
        ) : (
          <Text className="font-tajawal-bold text-[15px] text-brand-teal">تسجيل الخروج</Text>
        )}
      </Pressable>
      {error ? (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          className="mt-2 text-center font-tajawal text-[13px] leading-[20px] text-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
