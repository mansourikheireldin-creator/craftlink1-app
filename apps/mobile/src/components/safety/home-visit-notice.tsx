import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/onboarding/icon';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { colors } from '@/constants/colors';

type IconProps = ComponentProps<typeof Icon>;
type Tip = { text: string; icon: { ios: IconProps['ios']; material: IconProps['material'] } };

const MINOR_TIP: Tip = {
  text: 'عمرك أقل من 18 سنة: أخبر أحد والديك أو وليّ أمرك، ولا تستقبل الحرفي وأنت وحدك في المنزل',
  icon: { ios: 'person.2.fill', material: 'family_restroom' },
};

const TIPS: Record<'accept' | 'location', Tip[]> = {
  accept: [
    { text: 'راجع ملف الحرفي وتقييماته وشارة التوثيق قبل الموعد', icon: { ios: 'checkmark.seal', material: 'verified' } },
    { text: 'يُفضَّل أن يكون معك شخص آخر في المنزل أثناء العمل', icon: { ios: 'person.2', material: 'group' } },
    { text: 'اتفقا على السعر والعمل في المحادثة داخل التطبيق', icon: { ios: 'bubble.left.and.bubble.right', material: 'forum' } },
    { text: 'أبلغ عن أي سلوك مريب أو احظر الحرفي في أي وقت', icon: { ios: 'exclamationmark.shield', material: 'report' } },
  ],
  location: [
    { text: 'شارك موقعك فقط مع من اتفقت معه على العمل', icon: { ios: 'mappin.and.ellipse', material: 'location_on' } },
    { text: 'أبلغ عن أي سلوك مريب أو احظر الشخص في أي وقت', icon: { ios: 'exclamationmark.shield', material: 'report' } },
  ],
};

/**
 * Safety reminder shown right before a client invites a craftsman home (accepting an offer) or
 * someone shares their location in chat. Clients aged 15–17 get an extra tip first; the server works
 * the age out from today's date (`requiresSafetyNotice`), so it stops on their 18th birthday.
 */
export function HomeVisitNotice({
  variant,
  confirmLabel,
  onConfirm,
  onCancel,
  busy,
  children,
}: {
  variant: 'accept' | 'location';
  confirmLabel?: string;
  onConfirm?: () => void;
  onCancel: () => void;
  busy?: boolean;
  /** Extra controls in place of the single confirm button (e.g. two accept choices). */
  children?: ReactNode;
}) {
  const { state } = useOnboarding();
  const minor = state?.role === 'client' && state.requiresSafetyNotice;
  const tips = minor ? [MINOR_TIP, ...TIPS[variant]] : TIPS[variant];

  return (
    <View className="gap-2.5 rounded-[14px] border bg-ob-sand p-3.5" style={{ borderColor: colors.ob.border }}>
      <Text accessibilityRole="header" className="text-right font-tajawal-extrabold text-[15px] text-ob-text">
        قبل أن تتابع: سلامتك تهمنا
      </Text>
      {tips.map((tip) => (
        <View key={tip.text} className="flex-row-reverse items-start gap-2.5">
          <Icon ios={tip.icon.ios} material={tip.icon.material} size={20} />
          <Text
            className={`flex-1 text-right text-[13.5px] leading-[21px] ${tip === MINOR_TIP ? 'font-tajawal-bold text-ob-danger' : 'font-tajawal-medium text-ob-text'}`}>
            {tip.text}
          </Text>
        </View>
      ))}
      <View className="mt-1 gap-2">
        {children ?? (
          <Pressable
            onPress={onConfirm}
            disabled={busy}
            accessibilityRole="button"
            className={`min-h-[44px] items-center justify-center rounded-[12px] bg-ob-teal px-3 active:opacity-80 ${busy ? 'opacity-50' : ''}`}>
            <Text className="font-tajawal-bold text-[14.5px] text-white">{confirmLabel}</Text>
          </Pressable>
        )}
        <Pressable onPress={onCancel} disabled={busy} accessibilityRole="button" className="self-center py-1">
          <Text className="font-tajawal-bold text-[13.5px] text-ob-muted">رجوع</Text>
        </Pressable>
      </View>
    </View>
  );
}
