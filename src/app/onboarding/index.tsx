import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { colors } from '@/constants/colors';

/** Entry point: resumes onboarding at the step the server says is next. */
export default function OnboardingIndex() {
  const { state } = useOnboarding();

  if (!state) {
    return (
      <View className="flex-1 items-center justify-center bg-ob-sand">
        <ActivityIndicator size="large" color={colors.ob.teal} />
      </View>
    );
  }

  switch (state.step) {
    case 'client_profile':
      return <Redirect href="/onboarding/profile" />;
    case 'safety_notice':
      return <Redirect href="/onboarding/safety" />;
    case 'craftsman_profile':
      return <Redirect href="/onboarding/craftsman" />;
    case 'complete':
      return <Redirect href="/onboarding/welcome" />;
    default:
      return <Redirect href="/onboarding/role" />;
  }
}
