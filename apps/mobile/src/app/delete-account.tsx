import { useAuth, useClerk } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen } from '@/components/directory/client-screen';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { apiRequest } from '@/lib/api';
import { describeSaveError } from '@/lib/onboarding/errors';

const CONFIRM_WORD = 'حذف';
const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });
const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

const WHAT_GOES = [
  'ملفك الشخصي وملفك المهني إن وُجد',
  'طلباتك وعروضك ومحادثاتك وصورك',
  'قائمة المحظورين ووثائق التوثيق',
];

/**
 * Phase 12: delete the account (required by Google Play and the App Store). Reviews you wrote
 * stay on craftsmen's profiles without your name. This can't be undone.
 */
export default function DeleteAccountScreen() {
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const insets = useSafeAreaInsets();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = typed.trim() === CONFIRM_WORD;

  const remove = async () => {
    if (!confirmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await apiRequest<{ deleted: true }>('/api/account', {
        token: await getToken(),
        method: 'DELETE',
        body: { confirm: 'DELETE' },
      });
      // The Clerk account is gone on the server; end the local session too.
      await signOut().catch(() => undefined);
    } catch (err) {
      setError(describeSaveError(err, 'delete_account'));
      setBusy(false);
    }
  };

  return (
    <ClientScreen title="حذف الحساب" onBack={back}>
      <ScrollView contentContainerClassName="gap-3 px-5 pb-6 pt-4" keyboardShouldPersistTaps="handled">
        <Text className="text-right font-tajawal-extrabold text-[19px] text-ob-danger">حذف حسابك نهائياً</Text>
        <Text className="text-right font-tajawal text-[14.5px] leading-[23px] text-ob-text">سيتم حذف ما يلي ولا يمكن استرجاعه:</Text>
        <View className="gap-1.5">
          {WHAT_GOES.map((line) => (
            <Text key={line} className="text-right font-tajawal text-[14.5px] leading-[23px] text-ob-text">
              • {line}
            </Text>
          ))}
        </View>
        <Text className="text-right font-tajawal text-[13.5px] leading-[21px] text-ob-muted">
          التقييمات التي كتبتها تبقى على ملفات الحرفيين لكن دون اسمك.
        </Text>
        <Text className="mt-3 text-right font-tajawal-bold text-[14.5px] text-ob-text">{`للتأكيد، اكتب «${CONFIRM_WORD}»:`}</Text>
        <TextInput
          value={typed}
          onChangeText={setTyped}
          autoCorrect={false}
          accessibilityLabel={`اكتب ${CONFIRM_WORD} للتأكيد`}
          className="h-[50px] rounded-[14px] border bg-ob-card px-4 text-right font-tajawal-bold text-[16px] text-ob-text"
          style={[inputReset, { borderColor: confirmed ? colors.ob.danger : colors.ob.border }]}
        />
      </ScrollView>
      <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        <ErrorBanner message={error} />
        <OnboardingButton label="حذف الحساب نهائياً" onPress={remove} loading={busy} disabled={!confirmed} />
      </View>
    </ClientScreen>
  );
}
