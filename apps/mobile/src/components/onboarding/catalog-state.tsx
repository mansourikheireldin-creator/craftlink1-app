import { ActivityIndicator, Text, View } from 'react-native';

import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { colors } from '@/constants/colors';
import { OFFLINE_MESSAGE } from '@/lib/onboarding/errors';

/** Loading spinner or retry message while the craft/commune catalog isn't available. */
export function CatalogState({ status, onRetry }: { status: 'loading' | 'error'; onRetry: () => void }) {
  if (status === 'loading') {
    return (
      <View className="items-center py-12">
        <ActivityIndicator size="large" color={colors.ob.teal} accessibilityLabel="جارٍ التحميل" />
      </View>
    );
  }
  return (
    <View className="items-center gap-4 py-10">
      <Text accessibilityRole="alert" className="px-4 text-center font-tajawal-medium text-[15px] leading-[24px] text-ob-muted">
        {OFFLINE_MESSAGE}
      </Text>
      <View className="w-[200px]">
        <OnboardingButton label="إعادة المحاولة" onPress={onRetry} />
      </View>
    </View>
  );
}
