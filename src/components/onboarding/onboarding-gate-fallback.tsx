import { ActivityIndicator, Text, View } from 'react-native';

import { SignOutButton } from '@/components/auth/sign-out-button';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { GeometricPattern } from '@/components/onboarding/geometric-pattern';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { colors } from '@/constants/colors';
import { OFFLINE_MESSAGE } from '@/lib/onboarding/errors';

/**
 * Shown to a signed-in user while their onboarding state loads, or when it couldn't be loaded
 * and there is no offline hint. Lets them retry, or sign out of a stuck account.
 */
export function OnboardingGateFallback({ gate, onRetry }: { gate: 'loading' | 'error'; onRetry: () => void }) {
  return (
    <View className="flex-1 items-center justify-center bg-ob-sand px-8">
      <GeometricPattern />
      {gate === 'loading' ? (
        <ActivityIndicator size="large" color={colors.ob.teal} accessibilityLabel="جارٍ التحميل" />
      ) : (
        <View className="w-full max-w-[400px] gap-5">
          <Text
            accessibilityRole="alert"
            className="text-center font-tajawal-medium text-[16px] leading-[26px] text-ob-text">
            {OFFLINE_MESSAGE}
          </Text>
          <OnboardingButton label="إعادة المحاولة" onPress={onRetry} />
          <SignOutButton />
        </View>
      )}
      <AnimatedSplashOverlay />
    </View>
  );
}
