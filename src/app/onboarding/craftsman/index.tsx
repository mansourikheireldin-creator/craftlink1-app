import { Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { colors } from '@/constants/colors';
import { firstIncompleteStep, STEP_ROUTES } from '@/lib/onboarding/craftsman-form';

/** Entry point: resumes at the first step the saved draft hasn't completed. */
export default function CraftsmanOnboardingIndex() {
  const { draft, hydrated } = useCraftsmanDraft();

  if (!hydrated) {
    return (
      <View className="flex-1 items-center justify-center bg-ob-sand">
        <ActivityIndicator size="large" color={colors.ob.teal} />
      </View>
    );
  }
  return <Redirect href={STEP_ROUTES[firstIncompleteStep(draft)]} />;
}
