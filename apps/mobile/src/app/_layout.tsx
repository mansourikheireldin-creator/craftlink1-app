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
import { Platform, useColorScheme } from 'react-native';

import '@/global.css';
import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { OnboardingGateFallback } from '@/components/onboarding/onboarding-gate-fallback';
import { PushRegistrar } from '@/components/push-registrar';
import { OnboardingProvider, useOnboarding } from '@/components/onboarding/onboarding-provider';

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
  const { gate: onboardingGate, appRole, retry: retryOnboarding } = useOnboarding();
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

  // The web sign-in popup only hands the SSO result back to its opener; don't gate it.
  const isAuthPopup = Platform.OS === 'web' && typeof window !== 'undefined' && !!window.opener;

  // Signed in, but the server hasn't said yet whether onboarding is done (and there's no
  // offline hint): show a spinner, or a retry screen if the API is unreachable.
  if (isSignedIn && !isAuthPopup && (onboardingGate === 'loading' || onboardingGate === 'error')) {
    return <OnboardingGateFallback gate={onboardingGate} onRetry={retryOnboarding} />;
  }

  const inApp = isSignedIn && onboardingGate === 'app';
  // Each role has its own home; a completed craftsman never sees the client tabs, and vice versa.
  const inCraftsmanApp = inApp && appRole === 'craftsman';
  const inClientApp = inApp && appRole !== 'craftsman';
  const inOnboarding = isSignedIn && onboardingGate === 'onboarding';
  // Where any blocked route sends the user. Explicit targets: the (auth) group has no index
  // screen, so its default anchor 404s.
  const home = !isSignedIn
    ? '/sign-in'
    : inOnboarding
      ? '/onboarding'
      : inCraftsmanApp
        ? '/craftsman'
        : '/';

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={inClientApp} redirectTo={home}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="search" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="jobs/new" />
          <Stack.Screen name="jobs/[id]" />
        </Stack.Protected>
        <Stack.Protected guard={inCraftsmanApp} redirectTo={home}>
          <Stack.Screen name="craftsman" />
        </Stack.Protected>
        {/* Public craftsman profiles: clients browse them; craftsmen preview their own. */}
        <Stack.Protected guard={inApp} redirectTo={home}>
          <Stack.Screen name="craftsmen/[id]" />
          <Stack.Screen name="chat/[id]" />
          <Stack.Screen name="report" />
          <Stack.Screen name="privacy" />
          <Stack.Screen name="delete-account" />
        </Stack.Protected>
        {/* Onboarding until the server reports it complete; can't be skipped by navigating. */}
        <Stack.Protected guard={inOnboarding} redirectTo={home}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={!isSignedIn} redirectTo={home}>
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
      <OnboardingProvider>
        <RootNavigator />
        <PushRegistrar />
      </OnboardingProvider>
    </ClerkProvider>
  );
}

export default Sentry.wrap(RootLayout);
