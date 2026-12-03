import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Avatar } from '@/components/directory/avatar';
import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState, SectionHeader } from '@/components/directory/ui';
import { NotificationPrompt } from '@/components/notification-prompt';
import { ToggleRow } from '@/components/onboarding/controls';
import { Icon } from '@/components/onboarding/icon';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { craftLabel } from '@/lib/directory';
import { describeSaveError } from '@/lib/onboarding/errors';

const MAX_PORTFOLIO = 6;

function greeting(now = new Date()): string {
  return now.getHours() < 12 ? 'صباح الخير' : 'مساء الخير';
}

function ChecklistRow({ done, label, detail }: { done: boolean; label: string; detail?: string }) {
  return (
    <View className="min-h-[40px] flex-row-reverse items-center gap-2.5">
      <View
        className={`h-[22px] w-[22px] items-center justify-center rounded-full ${done ? 'bg-ob-success' : 'border'}`}
        style={done ? undefined : { borderColor: colors.ob.border }}>
        {done ? <Icon ios="checkmark" material="check" size={13} color="#FFFFFF" /> : null}
      </View>
      <Text className={`flex-1 text-right font-tajawal-medium text-[14.5px] ${done ? 'text-ob-muted' : 'text-ob-text'}`}>
        {label}
      </Text>
      {detail ? <Text className="font-tajawal text-[13px] text-ob-muted">{detail}</Text> : null}
    </View>
  );
}

/**
 * Craftsman home (design: "الصفحة الرئيسية (الحرفي)"): greeting, availability, what's missing
 * from the public profile, and — once jobs exist (Phase 6) — new client requests.
 */
export default function CraftsmanHomeScreen() {
  const { state, setAvailability } = useOnboarding();
  const c = state?.craftsman;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const available = optimistic ?? c?.availableNow ?? false;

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

  const craft = c ? craftLabel({ ...c.primaryCraft, nameFr: '', nameEn: '' }, c.otherCraftName) : '';
  const steps = c ? [!!c.photo, !!c.bio, c.portfolio.length > 0] : [];
  const doneCount = steps.filter(Boolean).length;
  const complete = steps.length > 0 && doneCount === steps.length;

  return (
    <ClientScreen>
      <ScrollView contentContainerClassName="px-5 pb-8" showsVerticalScrollIndicator={false}>
        {/* Header card (teal), as in the design. */}
        <View className="mt-3 flex-row-reverse items-center gap-4 rounded-[20px] bg-ob-teal px-5 py-5">
          <View className="rounded-full border-2 border-white/80">
            <Avatar path={c?.photo?.filePath ?? null} firstName={c?.firstName ?? ''} lastName={c?.lastName ?? ''} size={68} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="text-right font-tajawal-medium text-[14px] text-white/80">{greeting()}</Text>
            <Text numberOfLines={1} className="text-right font-tajawal-extrabold text-[21px] text-white">
              {c ? `${c.firstName} ${c.lastName}` : ''}
            </Text>
            <Text numberOfLines={1} className="text-right font-tajawal-medium text-[14px] text-white/85">
              {craft}
            </Text>
          </View>
        </View>

        {/* Availability */}
        <View
          className="mt-4 rounded-[16px] border px-4 py-2"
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
        <NotificationPrompt role="craftsman" />

        {/* Profile completeness */}
        {c ? (
          <View className="mt-3 gap-2 rounded-[16px] border bg-ob-card p-4" style={{ borderColor: colors.ob.border }}>
            <View className="flex-row-reverse items-center justify-between">
              <Text className="font-tajawal-bold text-[16px] text-ob-text">
                {complete ? 'ملفك المهني مكتمل' : 'أكمل ملفك المهني'}
              </Text>
              <Text className="font-tajawal-bold text-[14px] text-ob-teal">{`⁦${doneCount}/${steps.length}⁩`}</Text>
            </View>
            {/* Progress fills from the right in RTL. */}
            <View className="h-[6px] flex-row-reverse overflow-hidden rounded-full bg-ob-sand">
              <View className="h-full rounded-full bg-ob-teal" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
            </View>
            {!complete ? (
              <Text className="text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">
                الملفات التي فيها صورة ونبذة وصور أعمال يثق بها العملاء أكثر.
              </Text>
            ) : null}
            <View className="mt-1">
              <ChecklistRow done={!!c.photo} label="صورة الملف" />
              <ChecklistRow done={!!c.bio} label="نبذة عنك" />
              <ChecklistRow
                done={c.portfolio.length > 0}
                label="صور من أعمالك"
                detail={`⁦${c.portfolio.length}/${MAX_PORTFOLIO}⁩`}
              />
            </View>
            <View className="mt-2 flex-row-reverse gap-3">
              <Pressable
                onPress={() => router.push('/craftsman/edit-profile')}
                accessibilityRole="button"
                className="h-[46px] flex-1 items-center justify-center rounded-[12px] bg-ob-teal active:opacity-80">
                <Text className="font-tajawal-bold text-[15px] text-white">{complete ? 'تعديل الملف' : 'أكمل الآن'}</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push({ pathname: '/craftsmen/[id]', params: { id: c.id } })}
                accessibilityRole="button"
                accessibilityLabel="معاينة ملفي كما يراه العملاء"
                className="h-[46px] flex-1 items-center justify-center rounded-[12px] border active:opacity-80"
                style={{ borderColor: colors.ob.teal }}>
                <Text className="font-tajawal-bold text-[15px] text-ob-teal">معاينة ملفي</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {/* New requests (Phase 6) */}
        <View className="mt-7">
          <SectionHeader title="طلبات جديدة" />
          <View className="rounded-[16px] border bg-ob-card" style={{ borderColor: colors.ob.border }}>
            <EmptyState
              icon={{ ios: 'briefcase', material: 'work' }}
              title="لا توجد طلبات بعد"
              message="ستظهر هنا طلبات العملاء في حرفتك والبلديات التي تخدمها قريباً."
            />
          </View>
        </View>
      </ScrollView>
    </ClientScreen>
  );
}
