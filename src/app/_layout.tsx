import { ClerkProvider, useAuth } from '@clerk/expo';
import { tokenCache } from '@clerk/expo/token-cache';
import {
  Tajawal_400Regular,
  Tajawal_500Medium,
  Tajawal_700Bold,
  Tajawal_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/tajawal';
import * as Sentry from '@sentry/react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { useColorScheme } from 'react-native';

import '@/global.css';
import { AnimatedSplashOverlay } from '@/components/animated-icon';

Sentry.init({
  // The DSN is a public identifier for the Sentry project, safe to ship in the app bundle.
  dsn: 'https://f9ff93b4dbf8afa9cb21bc6006ee42bf@o4512442218250240.ingest.de.sentry.io/4512452789665872',
  environment: __DEV__ ? 'development' : 'production',
  // Performance tracing: capture every transaction in dev, 20% in production.
  tracesSampleRate: __DEV__ ? 1.0 : 0.2,
  // Names navigation transactions after Expo Router routes.
  integrations: [Sentry.expoRouterIntegration()],
});

SplashScreen.preventAutoHideAsync();

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
if (!publishableKey) {
  throw new Error('Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY — add it to .env (see .env.example).');
}

function RootNavigator() {
  const colorScheme = useColorScheme();
  const { isLoaded, isSignedIn, userId } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    Tajawal_400Regular,
    Tajawal_500Medium,
    Tajawal_700Bold,
    Tajawal_800ExtraBold,
  });

  useEffect(() => {
    if (fontError) Sentry.captureException(fontError);
  }, [fontError]);

  // Tag errors with the Clerk user id only — no email, phone or name.
  useEffect(() => {
    Sentry.setUser(userId ? { id: userId } : null);
  }, [userId]);

  // Keep the native splash up until fonts are ready (or failed, so we fall back to system fonts)
  // and Clerk has restored any saved session — otherwise sign-in flashes on every cold start.
  if ((!fontsLoaded && !fontError) || !isLoaded) return null;

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        {/* Explicit targets: the (auth) group has no index screen, so its default anchor 404s. */}
        <Stack.Protected guard={isSignedIn} redirectTo="/sign-in">
          <Stack.Screen name="(tabs)" />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn} redirectTo="/">
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        {/* Google/Apple redirect target — must stay reachable in both auth states. */}
        <Stack.Screen name="sso-callback" />
      </Stack>
    </ThemeProvider>
  );
}

function RootLayout() {
  return (
    <ClerkProvider publishableKey={publishableKey!} tokenCache={tokenCache}>
      <RootNavigator />
    </ClerkProvider>
  );
}

export default Sentry.wrap(RootLayout);
