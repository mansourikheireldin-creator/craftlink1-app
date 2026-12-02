import { useAuth } from '@clerk/expo';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { openFromNotification, registerForPush } from '@/lib/notifications';

/**
 * Registers this device for push once the user is signed in and inside the app (never on the
 * sign-in or onboarding screens), and opens the screen a tapped notification points to.
 */
export function PushRegistrar() {
  const { gate } = useOnboarding();
  const { userId, getToken } = useAuth();

  useEffect(() => {
    if (gate !== 'app' || !userId) return;
    void (async () => registerForPush(await getToken()))();
  }, [gate, userId, getToken]);

  useEffect(() => {
    if (Platform.OS === 'web' || gate !== 'app') return;
    // A tap that launched the app from a closed state…
    void Notifications.getLastNotificationResponseAsync().then(openFromNotification);
    // …and taps while it's running.
    const subscription = Notifications.addNotificationResponseReceivedListener(openFromNotification);
    return () => subscription.remove();
  }, [gate]);

  return null;
}
