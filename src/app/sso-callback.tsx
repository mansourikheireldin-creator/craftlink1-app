import { ActivityIndicator, View } from 'react-native';

import { colors } from '@/constants/colors';

/**
 * Landing route for Google/Apple sign-in. Clerk's `useSSO()` sends the browser here after the
 * provider (`AuthSession.makeRedirectUri({ path: 'sso-callback' })`). On web this page loads in the
 * sign-in popup, where <ClerkProvider> hands the result back to the opener and closes the popup;
 * on iOS/Android it catches the `craftlink://sso-callback` deep link. Nothing to render but a
 * spinner — the root layout's guards route the user once the session is active.
 */
export default function SSOCallback() {
  return (
    <View className="flex-1 items-center justify-center bg-brand-cream">
      <ActivityIndicator size="large" color={colors.brand.teal} />
    </View>
  );
}
