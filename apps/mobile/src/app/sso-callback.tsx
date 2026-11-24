import { useAuth } from '@clerk/expo';
import { Redirect } from 'expo-router';
import { ActivityIndicator, Platform, View } from 'react-native';

import { colors } from '@/constants/colors';

/**
 * Landing route for Google/Apple sign-in. Clerk's `useSSO()` sends the browser here after the
 * provider (`AuthSession.makeRedirectUri({ path: 'sso-callback' })`). On web this page loads in the
 * sign-in popup, where <ClerkProvider> hands the result back to the opener and closes the popup;
 * on iOS/Android it catches the `craftlink://sso-callback` deep link. This route sits outside the
 * root layout's protected groups, so once the session is active it sends the user to the app
 * itself; until then it shows a spinner.
 */
export default function SSOCallback() {
  const { isLoaded, isSignedIn } = useAuth();
  // Inside the web popup, leave it to <ClerkProvider> to return the result and close the window.
  const isWebPopup = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.opener;

  if (isLoaded && isSignedIn && !isWebPopup) return <Redirect href="/" />;

  return (
    <View className="flex-1 items-center justify-center bg-brand-cream">
      <ActivityIndicator size="large" color={colors.brand.teal} />
    </View>
  );
}
