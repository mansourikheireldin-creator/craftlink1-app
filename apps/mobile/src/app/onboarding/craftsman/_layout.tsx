import { Redirect, Stack } from 'expo-router';

import { CraftsmanDraftProvider } from '@/components/onboarding/craftsman-draft';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { colors } from '@/constants/colors';

/**
 * Craftsman onboarding, steps 2–6. Only for a user whose saved role is craftsman: anyone else is
 * sent back to role selection, and a finished onboarding goes to the success screen.
 */
export default function CraftsmanOnboardingLayout() {
  const { state } = useOnboarding();

  if (state?.step === 'complete') return <Redirect href="/onboarding/welcome" />;
  if (state && state.role !== 'craftsman') return <Redirect href="/onboarding/role" />;

  return (
    <CraftsmanDraftProvider>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ob.sand } }}>
        <Stack.Screen name="index" options={{ animation: 'none' }} />
        <Stack.Screen name="info" />
        <Stack.Screen name="crafts" />
        <Stack.Screen name="area" />
        <Stack.Screen name="hours" />
        <Stack.Screen name="profile" />
      </Stack>
    </CraftsmanDraftProvider>
  );
}
