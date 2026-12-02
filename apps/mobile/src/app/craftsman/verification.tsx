import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen, CLIENT_MAX_WIDTH } from '@/components/directory/client-screen';
import { Icon } from '@/components/onboarding/icon';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import { describeSaveError } from '@/lib/onboarding/errors';
import { type ImageRef, reportUploadFailure, uploadImages, UploadError, withDevCode } from '@/lib/uploads';

const MAX_CERTIFICATES = 5;
const COLUMNS = 3;
const GAP = 10;
const UPLOAD_FAILED = 'تعذّر رفع الصور. تحقّق من اتصالك وحاول مرة أخرى.';
const back = () => (router.canGoBack() ? router.back() : router.replace('/craftsman/more'));

const STATUS_COPY = {
  none: {
    title: 'وثّق حسابك',
    text: 'أرسل صور شهاداتك المهنية أو وثائق تثبت خبرتك. بعد المراجعة تظهر علامة «موثّق» على ملفك، فيثق بك العملاء أكثر.',
  },
  pending: { title: 'طلبك قيد المراجعة', text: 'سنراجع وثائقك قريباً. يمكنك استبدالها بإرسال صور جديدة.' },
  verified: { title: 'حسابك موثّق ✓', text: 'تظهر علامة «موثّق» على ملفك وفي نتائج البحث.' },
  rejected: { title: 'لم يُقبل طلب التوثيق', text: 'يمكنك إرسال وثائق أوضح أو مختلفة.' },
} as const;

/** Phase 9: the craftsman sends certificates for verification. They are uploaded as PRIVATE files. */
export default function VerificationScreen() {
  const { state, sendVerification } = useOnboarding();
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const verification = state?.craftsman?.verification ?? { status: 'none' as const, note: null };
  const copy = STATUS_COPY[verification.status];

  const [photos, setPhotos] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  /** Local URI → uploaded reference, so a retry doesn't upload the same photo twice. */
  const uploaded = useRef(new Map<string, ImageRef>());
  const tile = (Math.min(width, CLIENT_MAX_WIDTH) - 40 - GAP * (COLUMNS - 1)) / COLUMNS;

  const add = async () => {
    const room = MAX_CERTIFICATES - photos.length;
    if (room <= 0) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: room > 1,
        selectionLimit: room,
        quality: 0.8,
      });
      if (!result.canceled) setPhotos((list) => [...list, ...result.assets.map((a) => a.uri)].slice(0, MAX_CERTIFICATES));
    } catch (err) {
      Sentry.captureException(err, { tags: { area: 'verification', action: 'pick' } });
    }
  };

  const submit = async () => {
    if (saving || photos.length === 0) return;
    setSaving(true);
    setBanner(null);
    try {
      const token = await getToken();
      const pending = photos.filter((uri) => !uploaded.current.has(uri));
      const refs = await uploadImages(token, pending, { private: true });
      pending.forEach((uri, i) => uploaded.current.set(uri, refs[i]));
      await sendVerification(photos.map((uri) => uploaded.current.get(uri)!));
      setPhotos([]);
      uploaded.current.clear();
      setSent(true);
    } catch (err) {
      if (err instanceof UploadError || (err instanceof ApiRequestError && err.code === 'uploads_unavailable')) {
        setBanner(withDevCode(UPLOAD_FAILED, reportUploadFailure(err, 'verification')));
      } else if (err instanceof ApiRequestError && err.code === 'already_verified') {
        setBanner('حسابك موثّق بالفعل.');
      } else {
        setBanner(describeSaveError(err, 'verification'));
      }
    } finally {
      setSaving(false);
    }
  };

  const canSend = verification.status !== 'verified';

  return (
    <ClientScreen title="توثيق الحساب" onBack={back}>
      <ScrollView contentContainerClassName="px-5 pb-6 pt-4" showsVerticalScrollIndicator={false}>
        <View
          className="gap-2 rounded-[16px] border px-4 py-4"
          style={{
            borderColor: verification.status === 'verified' ? colors.ob.teal : colors.ob.border,
            backgroundColor: verification.status === 'verified' ? colors.ob.tealSoft : colors.ob.card,
          }}>
          <Text className="text-right font-tajawal-extrabold text-[18px] text-ob-text">{copy.title}</Text>
          <Text className="text-right font-tajawal text-[14.5px] leading-[23px] text-ob-muted">{copy.text}</Text>
          {verification.status === 'rejected' && verification.note ? (
            <Text className="text-right font-tajawal-medium text-[14px] leading-[22px] text-ob-danger">{verification.note}</Text>
          ) : null}
          {sent ? (
            <Text accessibilityLiveRegion="polite" className="text-right font-tajawal-bold text-[14px] text-ob-teal">
              تم إرسال وثائقك للمراجعة.
            </Text>
          ) : null}
        </View>

        {canSend ? (
          <>
            <View className="mb-2 mt-6 flex-row-reverse items-center justify-between">
              <Text className="font-tajawal-bold text-[16px] text-ob-text">صور الوثائق</Text>
              <Text className="font-tajawal text-[13px] text-ob-muted">{`⁦${photos.length}/${MAX_CERTIFICATES}⁩`}</Text>
            </View>
            <View className="flex-row-reverse flex-wrap" style={{ gap: GAP }}>
              {photos.map((uri) => (
                <View key={uri} style={{ width: tile, height: tile }}>
                  <Image source={{ uri }} style={{ width: tile, height: tile, borderRadius: 12 }} contentFit="cover" />
                  <Pressable
                    onPress={() => setPhotos((list) => list.filter((x) => x !== uri))}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="حذف الصورة"
                    className="absolute right-1.5 top-1.5 h-[26px] w-[26px] items-center justify-center rounded-full bg-black/55">
                    <Icon ios="xmark" material="close" size={13} color="#FFFFFF" />
                  </Pressable>
                </View>
              ))}
              {photos.length < MAX_CERTIFICATES ? (
                <Pressable
                  onPress={add}
                  accessibilityRole="button"
                  accessibilityLabel="إضافة صور الوثائق"
                  className="items-center justify-center rounded-[12px] border border-dashed active:opacity-70"
                  style={{ width: tile, height: tile, borderColor: colors.ob.teal }}>
                  <Icon ios="plus" material="add" size={26} />
                </Pressable>
              ) : null}
            </View>
            <View className="mt-3 flex-row-reverse items-start gap-2">
              <Icon ios="lock.fill" material="lock" size={16} color={colors.ob.muted} />
              <Text className="flex-1 text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">
                تُحفظ وثائقك بشكل خاص، ولا يراها إلا فريق المراجعة. لا تظهر للعملاء أبداً.
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>

      {canSend ? (
        <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
          <ErrorBanner message={banner} />
          <OnboardingButton label="إرسال للمراجعة" onPress={submit} loading={saving} disabled={photos.length === 0} />
        </View>
      ) : null}
    </ClientScreen>
  );
}
