import { useState } from 'react';
import { Text, View } from 'react-native';

import { SignOutButton } from '@/components/auth/sign-out-button';
import { ToggleRow } from '@/components/onboarding/controls';
import { craftIcon } from '@/components/onboarding/craftsman-controls';
import { Icon } from '@/components/onboarding/icon';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner, OnboardingScreen } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { describeSaveError } from '@/lib/onboarding/errors';

function SummaryRow({ icon, label, value }: { icon: Parameters<typeof Icon>[0]; label: string; value: string }) {
  return (
    <View className="min-h-[52px] flex-row-reverse items-center gap-3 border-b px-4" style={{ borderColor: colors.ob.border }}>
      <Icon {...icon} size={22} />
      <Text className="flex-1 text-right font-tajawal-medium text-[14px] text-ob-muted">{label}</Text>
      <Text className="font-tajawal-bold text-[15px] text-ob-text">{value}</Text>
    </View>
  );
}

/**
 * Craftsman dashboard (v1): confirms the craftsman role, summarizes the saved profile, and offers
 * the first real action — the "متاح الآن" switch, saved to the server. Job requests come later.
 */
export default function CraftsmanDashboard() {
  const { state, setAvailability } = useOnboarding();
  const c = state?.craftsman;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);

  const available = optimistic ?? c?.availableNow ?? false;
  const craftName = c ? (c.primaryCraft.slug === 'other' && c.otherCraftName ? c.otherCraftName : c.primaryCraft.nameAr) : '';

  const toggleAvailability = async (next: boolean) => {
    if (saving) return;
    setOptimistic(next);
    setSaving(true);
    setError(null);
    try {
      await setAvailability(next);
    } catch (err) {
      setError(describeSaveError(err, 'availability'));
    } finally {
      setOptimistic(null);
      setSaving(false);
    }
  };

  return (
    <OnboardingScreen footer={<SignOutButton />}>
      <View className="mb-5 gap-2">
        <View className="self-end rounded-full bg-ob-tealSoft px-3 py-1">
          <Text className="font-tajawal-bold text-[13px] text-ob-teal">حساب حرفي</Text>
        </View>
        <Text accessibilityRole="header" className="text-right font-tajawal-extrabold text-[26px] leading-[38px] text-ob-text">
          {c ? `مرحباً ${c.firstName}` : 'لوحة الحرفي'}
        </Text>
        <Text className="text-right font-tajawal text-[15px] leading-[24px] text-ob-muted">
          ملفك المهني جاهز. فعّل «متاح الآن» عندما تكون مستعداً لاستقبال الطلبات.
        </Text>
      </View>

      <View
        className="rounded-[16px] border px-4 py-2"
        style={{
          borderColor: available ? colors.ob.teal : colors.ob.border,
          backgroundColor: available ? colors.ob.tealSoft : colors.ob.card,
        }}>
        <ToggleRow label="متاح الآن" value={available} onValueChange={toggleAvailability} disabled={saving || !c} />
        <Text className="pb-2 text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">
          {available ? 'يرى العملاء أنك تستقبل الطلبات الآن' : 'لن تظهر كمتاح حتى تفعّل هذا الخيار'}
        </Text>
      </View>
      <View className="mt-2">
        <ErrorBanner message={error} />
      </View>

      {c ? (
        <View
          className="mt-4 overflow-hidden rounded-[16px] border"
          style={{ borderColor: colors.ob.border, backgroundColor: colors.ob.card }}>
          <SummaryRow icon={craftIcon(c.primaryCraft.slug)} label="الحرفة الرئيسية" value={craftName} />
          <SummaryRow icon={{ ios: 'square.grid.2x2', material: 'grid_view' }} label="تخصصات إضافية" value={String(c.specialtiesCount)} />
          <SummaryRow icon={{ ios: 'mappin.and.ellipse', material: 'location_on' }} label="البلدية الرئيسية" value={c.mainCommune.nameAr} />
          <SummaryRow icon={{ ios: 'map', material: 'map' }} label="البلديات التي تخدمها" value={String(c.servedCommunesCount)} />
          <SummaryRow icon={{ ios: 'calendar', material: 'calendar_month' }} label="أيام العمل في الأسبوع" value={String(c.workingDaysCount)} />
        </View>
      ) : null}

      <Text className="mt-4 px-1 text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">
        ستظهر هنا طلبات العملاء في منطقتك قريباً.
      </Text>
    </OnboardingScreen>
  );
}
