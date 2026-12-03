import { useAuth } from '@clerk/expo';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { colors } from '@/constants/colors';
import { useLoad } from '@/lib/directory';
import { openLegal } from '@/lib/legal';
import { describeSaveError } from '@/lib/onboarding/errors';
import { fetchBlocked, unblockUser, type BlockedUser } from '@/lib/safety';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Phase 10: "الخصوصية والأمان" — the people you blocked, and unblocking them. */
export default function PrivacyScreen() {
  const { getToken } = useAuth();
  const [version, setVersion] = useState(0);
  const list = useLoad(`blocked-${version}`, fetchBlocked);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unblock = async (u: BlockedUser) => {
    if (busy) return;
    setBusy(u.userId);
    setError(null);
    try {
      await unblockUser(await getToken(), u.userId);
      setVersion((n) => n + 1);
    } catch (err) {
      setError(describeSaveError(err, 'unblock'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <ClientScreen title="الخصوصية والأمان" onBack={back}>
      <ScrollView contentContainerClassName="grow px-5 pb-8 pt-4">
        <Text className="mb-1 text-right font-tajawal-bold text-[16px] text-ob-text">المستخدمون المحظورون</Text>
        <Text className="mb-3 text-right font-tajawal text-[13.5px] leading-[21px] text-ob-muted">
          لا يستطيع من حظرته مراسلتك، ولا يرى أحدكما الآخر في البحث والطلبات.
        </Text>
        {error ? <Text className="mb-2 text-right font-tajawal-medium text-[13px] text-ob-danger">{error}</Text> : null}
        {list.data && list.data.length > 0 ? (
          <View className="overflow-hidden rounded-[16px] border bg-ob-card" style={{ borderColor: colors.ob.border }}>
            {list.data.map((u, i) => (
              <View
                key={u.userId}
                className={`min-h-[56px] flex-row-reverse items-center gap-3 px-4 ${i ? 'border-t' : ''}`}
                style={{ borderColor: colors.ob.border }}>
                <Text className="flex-1 text-right font-tajawal-medium text-[15px] text-ob-text">{u.name}</Text>
                <Pressable
                  onPress={() => unblock(u)}
                  disabled={busy !== null}
                  accessibilityRole="button"
                  accessibilityLabel={`إلغاء حظر ${u.name}`}
                  className="rounded-full border border-ob-teal px-3 py-1.5 active:opacity-70">
                  <Text className="font-tajawal-bold text-[13px] text-ob-teal">{busy === u.userId ? '…' : 'إلغاء الحظر'}</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : list.loading && !list.data ? (
          <LoadingRow />
        ) : list.error && !list.data ? (
          <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: list.reload }} />
        ) : (
          <Text className="text-right font-tajawal text-[14px] text-ob-muted">لم تحظر أحداً.</Text>
        )}

        <View className="mt-10 border-t pt-5" style={{ borderColor: colors.ob.border }}>
          <Text className="mb-3 text-right font-tajawal-bold text-[16px] text-ob-text">المستندات القانونية</Text>
          <View className="overflow-hidden rounded-[16px] border bg-ob-card" style={{ borderColor: colors.ob.border }}>
            {(
              [
                ['privacy', 'سياسة الخصوصية'],
                ['terms', 'شروط الاستخدام'],
              ] as const
            ).map(([doc, label], i) => (
              <Pressable
                key={doc}
                onPress={() => openLegal(doc)}
                accessibilityRole="link"
                className={`min-h-[52px] flex-row-reverse items-center px-4 active:bg-ob-tealSoft ${i ? 'border-t' : ''}`}
                style={{ borderColor: colors.ob.border }}>
                <Text className="flex-1 text-right font-tajawal-medium text-[15px] text-ob-text">{label}</Text>
                <Text className="font-tajawal text-[18px] text-ob-muted">‹</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="mt-10 border-t pt-5" style={{ borderColor: colors.ob.border }}>
          <Text className="mb-1 text-right font-tajawal-bold text-[16px] text-ob-text">حذف الحساب</Text>
          <Text className="mb-3 text-right font-tajawal text-[13.5px] leading-[21px] text-ob-muted">
            يحذف حسابك وكل بياناتك وصورك نهائياً.
          </Text>
          <Pressable
            onPress={() => router.push('/delete-account')}
            accessibilityRole="button"
            className="min-h-[48px] items-center justify-center rounded-[12px] border border-ob-danger bg-ob-card active:opacity-80">
            <Text className="font-tajawal-bold text-[15px] text-ob-danger">حذف حسابي</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ClientScreen>
  );
}
