import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { colors } from '@/constants/colors';

/** Ends the Clerk session; the root layout's route guards then return the user to sign-in. */
export function SignOutButton() {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);

  const handlePress = async () => {
    setBusy(true);
    try {
      await signOut();
    } catch (error) {
      Sentry.captureException(error, { tags: { area: 'auth', screen: 'sign-out' } });
      setBusy(false);
    }
  };

  return (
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
  );
}
