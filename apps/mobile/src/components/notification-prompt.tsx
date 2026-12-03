import { useAuth } from '@clerk/expo';
import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';
import { pushPermission, registerForPush } from '@/lib/notifications';

const DISMISSED_KEY = 'push.prompt.dismissed';

const COPY = {
  client: 'نُعلمك فور وصول عرض من حرفي أو رسالة جديدة، حتى لا تفوتك.',
  craftsman: 'نُعلمك فور نشر طلب جديد في حرفتك وبلدياتك، وعند وصول رسالة أو قبول عرضك.',
} as const;

/**
 * Phase 12: notification permission is asked only after this explanation, never on app start.
 * Shown while the OS prompt is still possible and the user hasn't chosen "not now".
 */
export function NotificationPrompt({ role }: { role: 'client' | 'craftsman' }) {
  const { getToken } = useAuth();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const [permission, dismissed] = await Promise.all([
        pushPermission(),
        SecureStore.getItemAsync(DISMISSED_KEY).catch(() => null),
      ]);
      if (alive) setVisible(permission === 'ask' && dismissed !== '1');
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (!visible) return null;

  const enable = async () => {
    setBusy(true);
    await registerForPush(await getToken(), { ask: true });
    // Whatever the answer, the OS remembers it; the card has done its job.
    setVisible(false);
    setBusy(false);
  };

  const later = () => {
    setVisible(false);
    void SecureStore.setItemAsync(DISMISSED_KEY, '1').catch(() => undefined);
  };

  return (
    <View className="mt-5 gap-3 rounded-[16px] border bg-ob-card p-4" style={{ borderColor: colors.ob.border }}>
      <View className="flex-row-reverse items-center gap-3">
        <View className="h-[40px] w-[40px] items-center justify-center rounded-full bg-ob-tealSoft">
          <Icon ios="bell.badge" material="notifications_active" size={22} />
        </View>
        <View className="flex-1">
          <Text className="text-right font-tajawal-bold text-[15px] text-ob-text">فعّل الإشعارات</Text>
          <Text className="text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">{COPY[role]}</Text>
        </View>
      </View>
      <View className="flex-row-reverse gap-2">
        <Pressable
          onPress={enable}
          disabled={busy}
          accessibilityRole="button"
          className={`min-h-[42px] flex-1 items-center justify-center rounded-[12px] bg-ob-teal active:opacity-80 ${busy ? 'opacity-50' : ''}`}>
          <Text className="font-tajawal-bold text-[14px] text-white">تفعيل</Text>
        </Pressable>
        <Pressable
          onPress={later}
          disabled={busy}
          accessibilityRole="button"
          className="min-h-[42px] items-center justify-center rounded-[12px] px-4 active:opacity-70">
          <Text className="font-tajawal-bold text-[14px] text-ob-muted">ليس الآن</Text>
        </Pressable>
      </View>
    </View>
  );
}
