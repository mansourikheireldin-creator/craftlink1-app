import { Stack } from 'expo-router';

import { colors } from '@/constants/colors';

/** Craftsman area (completed craftsmen only; guarded by the root layout). */
export default function CraftsmanLayout() {
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ob.sand } }} />;
}
