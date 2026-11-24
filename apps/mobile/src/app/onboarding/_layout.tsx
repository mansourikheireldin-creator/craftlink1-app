import { Stack } from 'expo-router';

import { colors } from '@/constants/colors';

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ob.sand } }}>
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      {/* Role selection is the first step: nothing to swipe back to. */}
      <Stack.Screen name="role" options={{ gestureEnabled: false }} />
      <Stack.Screen name="profile" />
      <Stack.Screen name="safety" />
      {/* Craftsman steps 2–6 (its own stack, sharing one on-device draft). */}
      <Stack.Screen name="craftsman" />
      {/* Onboarding is saved by now; leaving goes forward to the app, not back. */}
      <Stack.Screen name="welcome" options={{ gestureEnabled: false, animation: 'fade' }} />
    </Stack>
  );
}
