import { useUser } from '@clerk/expo';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ModeSwitchCard } from '@/components/account/mode-switch-card';
import { SignOutButton } from '@/components/auth/sign-out-button';
import { Avatar } from '@/components/directory/avatar';
import { ClientScreen } from '@/components/directory/client-screen';
import { Icon } from '@/components/onboarding/icon';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { colors } from '@/constants/colors';
import { craftLabel } from '@/lib/directory';

type IconName = Pick<Parameters<typeof Icon>[0], 'ios' | 'material'>;

function Row({ label, icon, onPress, soon }: { label: string; icon: IconName; onPress?: () => void; soon?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={soon ? `${label}، قريباً` : label}
      className="min-h-[54px] flex-row-reverse items-center gap-3 px-4 active:bg-ob-sand">
      <Icon {...icon} size={22} />
      <Text className="flex-1 text-right font-tajawal-medium text-[15px] text-ob-text">{label}</Text>
      {soon ? (
        <Text className="rounded-full bg-ob-sand px-2.5 py-0.5 font-tajawal-medium text-[12px] text-ob-muted">قريباً</Text>
      ) : (
        <Icon ios="chevron.left" material="arrow_back_ios_new" size={14} color={colors.ob.muted} />
      )}
    </Pressable>
  );
}

/** "المزيد" — the craftsman's account: profile editing, public profile, settings, sign out. */
export default function CraftsmanMoreScreen() {
  const { state } = useOnboarding();
  const { user } = useUser();
  const c = state?.craftsman;
  const email = user?.primaryEmailAddress?.emailAddress;

  return (
    <ClientScreen title="المزيد">
      <ScrollView contentContainerClassName="px-5 pb-10">
        <View className="items-center gap-1.5 py-6">
          <Avatar path={c?.photo?.filePath ?? null} firstName={c?.firstName ?? '؟'} lastName={c?.lastName ?? ''} size={88} />
          {c ? (
            <>
              <Text className="mt-1 font-tajawal-bold text-[20px] text-ob-text">
                {c.firstName} {c.lastName}
              </Text>
              <Text className="font-tajawal-medium text-[14px] text-ob-teal">
                {craftLabel({ ...c.primaryCraft, nameFr: '', nameEn: '' }, c.otherCraftName)}
              </Text>
            </>
          ) : null}
          {email ? <Text className="font-tajawal text-[13.5px] text-ob-muted">{email}</Text> : null}
        </View>

        <View className="overflow-hidden rounded-[16px] border bg-ob-card" style={{ borderColor: colors.ob.border }}>
          <Row
            label="تعديل الملف المهني"
            icon={{ ios: 'pencil', material: 'edit' }}
            onPress={() => router.push('/craftsman/edit-profile')}
          />
          <View className="h-px" style={{ backgroundColor: colors.ob.border }} />
          <Row
            label="معاينة ملفي العام"
            icon={{ ios: 'eye', material: 'visibility' }}
            onPress={c ? () => router.push({ pathname: '/craftsmen/[id]', params: { id: c.id } }) : undefined}
          />
          <View className="h-px" style={{ backgroundColor: colors.ob.border }} />
          <Row
            label={c?.verification?.status === 'verified' ? 'حسابك موثّق ✓' : 'توثيق الحساب'}
            icon={{ ios: 'checkmark.seal', material: 'verified' }}
            onPress={() => router.push('/craftsman/verification')}
          />
        </View>

        <View className="mt-4 overflow-hidden rounded-[16px] border bg-ob-card" style={{ borderColor: colors.ob.border }}>
          <Row
            label="حرفتي وتخصصاتي"
            icon={{ ios: 'hammer', material: 'construction' }}
            onPress={() => router.push('/craftsman/edit-crafts')}
          />
          <View className="h-px" style={{ backgroundColor: colors.ob.border }} />
          <Row
            label="البلديات وأوقات العمل"
            icon={{ ios: 'calendar', material: 'calendar_month' }}
            onPress={() => router.push('/craftsman/edit-area')}
          />
          <View className="h-px" style={{ backgroundColor: colors.ob.border }} />
          <Row label="الخصوصية والأمان" icon={{ ios: 'lock', material: 'lock' }} onPress={() => router.push('/privacy')} />
          <View className="h-px" style={{ backgroundColor: colors.ob.border }} />
          <Row label="اللغة" icon={{ ios: 'globe', material: 'language' }} soon />
          <View className="h-px" style={{ backgroundColor: colors.ob.border }} />
          <Row label="الدعم والمساعدة" icon={{ ios: 'questionmark.circle', material: 'help' }} soon />
        </View>

        <ModeSwitchCard target="client" />

        <View className="mt-6">
          <SignOutButton />
        </View>
      </ScrollView>
    </ClientScreen>
  );
}
