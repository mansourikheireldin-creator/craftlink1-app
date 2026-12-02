import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/onboarding/icon';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import type { Role } from '@/lib/onboarding/onboarding-api';
import { describeSaveError } from '@/lib/onboarding/errors';

const TOO_YOUNG = 'يجب أن يكون عمرك 18 سنة على الأقل لتصبح حرفياً.';

function copyFor(target: Role, hasProfile: boolean) {
  if (target === 'client') {
    return { title: 'التبديل إلى وضع العميل', subtitle: 'ابحث عن حرفيين واطلب خدماتهم' };
  }
  return hasProfile
    ? { title: 'التبديل إلى وضع الحرفي', subtitle: 'استقبل طلبات العملاء وأدر ملفك المهني' }
    : { title: 'أصبح حرفياً', subtitle: 'أنشئ ملفاً مهنياً واستقبل طلبات العملاء' };
}

/**
 * Switches the account to the other mode (Phase 5). For a client without a craftsman profile it
 * starts the craftsman sign-up; the root layout's guards open the right screens afterwards.
 */
export function ModeSwitchCard({ target }: { target: Role }) {
  const { state, switchMode } = useOnboarding();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { title, subtitle } = copyFor(target, state?.modes.includes(target) ?? false);

  const onPress = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await switchMode(target);
    } catch (err) {
      setError(err instanceof ApiRequestError && err.code === 'too_young' ? TOO_YOUNG : describeSaveError(err, 'switch_mode'));
      setBusy(false);
    }
  };

  return (
    <View className="mt-4">
      <Pressable
        onPress={onPress}
        disabled={busy || !state}
        accessibilityRole="button"
        accessibilityLabel={`${title}، ${subtitle}`}
        accessibilityState={{ busy }}
        className="min-h-[64px] flex-row-reverse items-center gap-3 rounded-[16px] border px-4 py-3 active:opacity-80"
        style={{ borderColor: colors.ob.teal, backgroundColor: colors.ob.tealSoft }}>
        <Icon ios="arrow.left.arrow.right" material="swap_horiz" size={24} />
        <View className="flex-1">
          <Text className="text-right font-tajawal-bold text-[15.5px] text-ob-teal">{title}</Text>
          <Text className="text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">{subtitle}</Text>
        </View>
        {busy ? <ActivityIndicator color={colors.ob.teal} /> : null}
      </Pressable>
      {error ? (
        <Text accessibilityRole="alert" className="mt-2 px-1 text-right font-tajawal-medium text-[13px] text-ob-danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
