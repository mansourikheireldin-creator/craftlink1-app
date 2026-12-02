import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { Platform } from 'react-native';

import { apiRequest } from '@/lib/api';

/**
 * Push notifications. Remote pushes need a development or store build with an EAS project id
 * (`npx eas-cli init` writes it to app.json); in Expo Go or on a simulator registration is
 * skipped quietly and the app works without pushes.
 */

// Show notifications while the app is open too.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

let registeredToken: string | null = null;

function projectId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined;
  return extra?.eas?.projectId ?? Constants.easConfig?.projectId ?? undefined;
}

/**
 * Asks for permission (once; the OS remembers the answer), gets this device's Expo push token and
 * saves it for the signed-in user. Safe to call on every app start.
 */
export async function registerForPush(token: string | null): Promise<void> {
  if (Platform.OS === 'web' || !Device.isDevice || !projectId()) return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'الإشعارات',
        importance: AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;

    const push = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
    await apiRequest('/api/push-token', {
      token,
      method: 'PUT',
      body: { token: push, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
    });
    registeredToken = push;
  } catch (err) {
    Sentry.captureException(err, { tags: { area: 'push', action: 'register' } });
  }
}

/** On sign-out: stop sending this user's notifications to this device. */
export async function unregisterPush(token: string | null): Promise<void> {
  if (!registeredToken) return;
  try {
    await apiRequest('/api/push-token', { token, method: 'DELETE', body: { token: registeredToken } });
  } catch (err) {
    Sentry.captureException(err, { tags: { area: 'push', action: 'unregister' } });
  } finally {
    registeredToken = null;
  }
}

/** Opens the screen a tapped notification points to (data.url, e.g. "/chat/<id>"). */
export function openFromNotification(response: Notifications.NotificationResponse | null): void {
  const url = response?.notification.request.content.data?.url;
  if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
}
