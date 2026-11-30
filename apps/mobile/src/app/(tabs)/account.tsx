import { useUser } from '@clerk/expo';
import { ScrollView, Text, View } from 'react-native';

import { SignOutButton } from '@/components/auth/sign-out-button';
import { Avatar } from '@/components/directory/avatar';
import { ClientScreen } from '@/components/directory/client-screen';
import { Icon } from '@/components/onboarding/icon';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { colors } from '@/constants/colors';

const ROWS: { label: string; ios: Parameters<typeof Icon>[0]['ios']; material: Parameters<typeof Icon>[0]['material'] }[] = [
  { label: 'الملف الشخصي', ios: 'person', material: 'person' },
  { label: 'الخصوصية والأمان', ios: 'lock', material: 'lock' },
  { label: 'اللغة', ios: 'globe', material: 'language' },
  { label: 'الدعم والمساعدة', ios: 'questionmark.circle', material: 'help' },
];

/** "حسابي" — who is signed in, and sign out. Settings rows open in later phases. */
export default function AccountScreen() {
  const { state } = useOnboarding();
  const { user } = useUser();
  const firstName = state?.profile?.firstName ?? user?.firstName ?? '';
  const lastName = state?.profile?.lastName ?? user?.lastName ?? '';
  const email = user?.primaryEmailAddress?.emailAddress;

  return (
    <ClientScreen title="حسابي">
      <ScrollView contentContainerClassName="px-5 pb-10">
        <View className="items-center gap-2 py-6">
          <Avatar path={null} firstName={firstName || '؟'} lastName={lastName} size={88} />
          {firstName || lastName ? (
            <Text className="font-tajawal-bold text-[20px] text-ob-text">
              {firstName} {lastName}
            </Text>
          ) : null}
          {email ? <Text className="font-tajawal text-[14px] text-ob-muted">{email}</Text> : null}
        </View>

        <View className="overflow-hidden rounded-[16px] border bg-ob-card" style={{ borderColor: colors.ob.border }}>
          {ROWS.map((row, i) => (
            <View
              key={row.label}
              className={`min-h-[54px] flex-row-reverse items-center gap-3 px-4 ${i ? 'border-t' : ''}`}
              style={{ borderColor: colors.ob.border }}
              accessibilityLabel={`${row.label}، قريباً`}>
              <Icon ios={row.ios} material={row.material} size={22} />
              <Text className="flex-1 text-right font-tajawal-medium text-[15px] text-ob-text">{row.label}</Text>
              <Text className="rounded-full bg-ob-sand px-2.5 py-0.5 font-tajawal-medium text-[12px] text-ob-muted">قريباً</Text>
            </View>
          ))}
        </View>

        <View className="mt-6">
          <SignOutButton />
        </View>
      </ScrollView>
    </ClientScreen>
  );
}
