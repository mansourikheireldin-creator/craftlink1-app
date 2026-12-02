import { useAuth } from '@clerk/expo';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen } from '@/components/directory/client-screen';
import { Icon } from '@/components/onboarding/icon';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { describeSaveError } from '@/lib/onboarding/errors';
import { REPORT_DETAILS_MAX, REPORT_REASONS, sendReport, type ReportReason, type ReportTarget } from '@/lib/safety';

const TARGETS: ReportTarget[] = ['craftsman', 'job', 'message', 'review', 'user'];
const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });
const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Phase 10: report a profile, request, message, review or user. Opened with ?type=&id=. */
export default function ReportScreen() {
  const { type, id } = useLocalSearchParams<{ type: string; id: string }>();
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const target = TARGETS.includes(type as ReportTarget) ? (type as ReportTarget) : null;

  const submit = async () => {
    if (!target || !id || !reason || saving) return;
    setSaving(true);
    setBanner(null);
    try {
      await sendReport(await getToken(), { targetType: target, targetId: id, reason, details: details.trim() || null });
      setSent(true);
    } catch (err) {
      setBanner(describeSaveError(err, 'report'));
    } finally {
      setSaving(false);
    }
  };

  if (sent) {
    return (
      <ClientScreen title="إبلاغ" onBack={back}>
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Icon ios="checkmark.circle.fill" material="check_circle" size={52} />
          <Text className="text-center font-tajawal-bold text-[18px] text-ob-text">شكراً، وصلنا بلاغك</Text>
          <Text className="text-center font-tajawal text-[14.5px] leading-[23px] text-ob-muted">
            سيراجعه فريقنا. يمكنك أيضاً حظر هذا الشخص حتى لا يتواصل معك.
          </Text>
          <View className="mt-2 w-full">
            <OnboardingButton label="رجوع" onPress={back} />
          </View>
        </View>
      </ClientScreen>
    );
  }

  return (
    <ClientScreen title="إبلاغ" onBack={back}>
      <ScrollView contentContainerClassName="gap-3 px-5 pb-6 pt-4" keyboardShouldPersistTaps="handled">
        <Text className="text-right font-tajawal-bold text-[16px] text-ob-text">ما المشكلة؟</Text>
        <View accessibilityRole="radiogroup" className="gap-2">
          {REPORT_REASONS.map((r) => {
            const selected = reason === r.value;
            return (
              <Pressable
                key={r.value}
                onPress={() => setReason(r.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                className="min-h-[50px] flex-row-reverse items-center gap-3 rounded-[14px] border bg-ob-card px-4"
                style={{ borderColor: selected ? colors.ob.teal : colors.ob.border }}>
                <View
                  className="h-[20px] w-[20px] items-center justify-center rounded-full border-2"
                  style={{ borderColor: selected ? colors.ob.teal : colors.ob.muted }}>
                  {selected ? <View className="h-[10px] w-[10px] rounded-full bg-ob-teal" /> : null}
                </View>
                <Text className="flex-1 text-right font-tajawal-medium text-[15px] text-ob-text">{r.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <TextInput
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={REPORT_DETAILS_MAX}
          placeholder="تفاصيل إضافية (اختياري)"
          placeholderTextColor={colors.ob.muted}
          accessibilityLabel="تفاصيل البلاغ"
          className="min-h-[90px] rounded-[14px] border bg-ob-card px-4 py-3 text-right font-tajawal text-[15px] text-ob-text"
          style={[inputReset, { borderColor: colors.ob.border, textAlignVertical: 'top' }]}
        />
      </ScrollView>
      <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        <ErrorBanner message={banner ?? (target && id ? null : 'تعذّر فتح البلاغ.')} />
        <OnboardingButton label="إرسال البلاغ" onPress={submit} loading={saving} disabled={!target || !id || !reason} />
      </View>
    </ClientScreen>
  );
}
