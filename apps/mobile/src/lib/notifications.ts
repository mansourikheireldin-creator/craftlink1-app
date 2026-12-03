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
 * (in app.json); in Expo Go or on a simulator registration is skipped quietly and the app works
 * without pushes.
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

export type PushPermission = 'granted' | 'ask' | 'denied' | 'unavailable';

/** Where notification permission stands, without asking: "ask" means the OS prompt can still be shown. */
export async function pushPermission(): Promise<PushPermission> {
  if (Platform.OS === 'web' || !Device.isDevice || !projectId()) return 'unavailable';
  try {
    const { status, canAskAgain } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    return canAskAgain ? 'ask' : 'denied';
  } catch {
    return 'unavailable';
  }
}

/**
 * Gets this device's Expo push token and saves it for the signed-in user. Safe on every app start:
 * without `ask` it only registers when permission was already given (Phase 12: the OS prompt is
 * shown only after the in-app explanation, see NotificationPrompt).
 */
export async function registerForPush(token: string | null, { ask = false }: { ask?: boolean } = {}): Promise<boolean> {
  if (Platform.OS === 'web' || !Device.isDevice || !projectId()) return false;
  try {
    if (Platform.OS === 'android') {
      // Android 13+ shows the permission prompt only once a channel exists.
      await Notifications.setNotificationChannelAsync('default', {
        name: 'الإشعارات',
        importance: AndroidImportance.HIGH,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted' && ask) status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return false;

    const push = (await Notifications.getExpoPushTokenAsync({ projectId: projectId() })).data;
    await apiRequest('/api/push-token', {
      token,
      method: 'PUT',
      body: { token: push, platform: Platform.OS === 'ios' ? 'ios' : 'android' },
    });
    registeredToken = push;
    return true;
  } catch (err) {
    Sentry.captureException(err, { tags: { area: 'push', action: 'register' } });
    return false;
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
