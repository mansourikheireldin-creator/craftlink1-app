import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, Text, TextInput, View } from 'react-native';

import { SectionLabel } from '@/components/onboarding/craftsman-controls';
import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { Icon } from '@/components/onboarding/icon';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { ApiRequestError, NetworkError } from '@/lib/api';
import {
  BIO_MAX,
  CRAFTSMAN_TOTAL_STEPS,
  firstIncompleteStep,
  MAX_PORTFOLIO,
  serverMessage,
  STEP_NUMBER,
  STEP_ROUTES,
  stepForServerField,
  toPayload,
  validateProfileStep,
} from '@/lib/onboarding/craftsman-form';
import { describeSaveError } from '@/lib/onboarding/errors';
import { type ImageRef, reportUploadFailure, uploadImages, UploadError, withDevCode } from '@/lib/uploads';

const UPLOAD_FAILED = 'تعذّر رفع الصور. تحقّق من اتصالك وحاول مرة أخرى، أو تخطَّ هذه الخطوة الآن.';

const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });
const COLUMNS = 3;

async function pickImages(limit: number): Promise<string[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    // Square crop only makes sense for the single profile photo.
    allowsEditing: limit === 1,
    aspect: [1, 1],
    quality: 0.8,
  });
  return result.canceled ? [] : result.assets.slice(0, limit).map((a) => a.uri);
}

/**
 * Step 6: optional professional profile — photo, bio (300 characters) and up to 6 portfolio
 * photos — then submits the whole craftsman onboarding to the server.
 *
 * Images: picked photos stay in the on-device draft as local URIs. On "continue" they are uploaded
 * straight to ImageKit (signed by our API) and only their { fileId, filePath } is submitted.
 * "Skip" submits without bio or photos.
 */
export default function CraftsmanProfileScreen() {
  const { submitCraftsman, retry } = useOnboarding();
  const { getToken } = useAuth();
  /** Local URI → uploaded reference, so a retry after an error doesn't upload the same photo twice. */
  const uploaded = useRef(new Map<string, ImageRef>());
  const { draft, hydrated, update, setServerErrors } = useCraftsmanDraft();
  const p = draft.profile;
  const [saving, setSaving] = useState<'continue' | 'skip' | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const errors = validateProfileStep(p);
  const bioLength = [...p.bio].length;

  const choosePhoto = async () => {
    try {
      const [uri] = await pickImages(1);
      if (uri) update('profile', { photoUri: uri });
    } catch (err) {
      Sentry.captureException(err, { tags: { area: 'onboarding', action: 'pick_photo' } });
    }
  };
  const addPortfolio = async () => {
    const room = MAX_PORTFOLIO - p.portfolio.length;
    if (room <= 0) return;
    try {
      const uris = await pickImages(room);
      if (uris.length) update('profile', { portfolio: [...p.portfolio, ...uris].slice(0, MAX_PORTFOLIO) });
    } catch (err) {
      Sentry.captureException(err, { tags: { area: 'onboarding', action: 'pick_portfolio' } });
    }
  };
  const removePortfolio = (uri: string) => update('profile', { portfolio: p.portfolio.filter((u) => u !== uri) });

  const submit = async (mode: 'continue' | 'skip') => {
    if (saving) return;
    // Every earlier step must be complete (e.g. after a restart with an old draft).
    const incomplete = firstIncompleteStep(draft);
    if (incomplete !== 'profile') {
      router.push(STEP_ROUTES[incomplete]);
      return;
    }
    if (mode === 'continue' && errors.bio) return;

    setSaving(mode);
    setBanner(null);
    try {
      const payload = toPayload(draft);
      if (mode === 'skip') {
        await submitCraftsman({ ...payload, bio: null, photo: null, portfolio: [] });
      } else {
        const local = [...(p.photoUri ? [p.photoUri] : []), ...p.portfolio];
        const pending = local.filter((uri) => !uploaded.current.has(uri));
        const refs = await uploadImages(await getToken(), pending);
        pending.forEach((uri, i) => uploaded.current.set(uri, refs[i]));
        const refFor = (uri: string) => uploaded.current.get(uri)!;
        await submitCraftsman({
          ...payload,
          photo: p.photoUri ? refFor(p.photoUri) : null,
          portfolio: p.portfolio.map(refFor),
        });
      }
      router.replace('/onboarding/welcome');
    } catch (err) {
      if (
        err instanceof UploadError ||
        (err instanceof ApiRequestError && (err.code === 'uploads_unavailable' || err.code === 'invalid_upload'))
      ) {
        // Photos stay in the draft: the user can retry, or skip and add them later.
        setBanner(withDevCode(UPLOAD_FAILED, reportUploadFailure(err, 'onboarding_profile')));
      } else if (err instanceof ApiRequestError && err.status === 422 && err.fields.length) {
        // Show each message on its field and go back to the first step with a problem.
        setServerErrors(Object.fromEntries(err.fields.map((f) => [f.field, serverMessage(f.field, f.code)])));
        router.push(STEP_ROUTES[stepForServerField(err.fields[0].field)]);
      } else if (err instanceof ApiRequestError && err.status === 409) {
        // Already completed (or the role changed elsewhere): resync and route from the server.
        retry();
      } else if (err instanceof NetworkError) {
        // A timeout or dropped connection can happen after the server saved the profile: say so,
        // and re-read the server state so a saved profile moves on instead of being resubmitted.
        setBanner(describeSaveError(err, 'craftsman_profile'));
        retry();
      } else {
        setBanner(describeSaveError(err, 'craftsman_profile'));
      }
    } finally {
      setSaving(null);
    }
  };

  const slots: (string | null)[] = [...p.portfolio, ...Array(MAX_PORTFOLIO - p.portfolio.length).fill(null)];
  const rows: (string | null)[][] = [];
  for (let i = 0; i < slots.length; i += COLUMNS) rows.push(slots.slice(i, i + COLUMNS));

  return (
    <OnboardingScreen
      step={STEP_NUMBER.profile}
      totalSteps={CRAFTSMAN_TOTAL_STEPS}
      onBack={() => (router.canGoBack() ? router.back() : router.replace(STEP_ROUTES.hours))}
      footer={
        <>
          <ErrorBanner message={banner} />
          <OnboardingButton
            label="متابعة"
            onPress={() => submit('continue')}
            loading={saving === 'continue'}
            disabled={!hydrated || !!errors.bio || saving === 'skip'}
          />
          <OnboardingButton
            label="تخطي الآن"
            variant="link"
            onPress={() => submit('skip')}
            loading={saving === 'skip'}
            disabled={!hydrated || saving === 'continue'}
          />
        </>
      }>
      <ScreenHeading title="أنشئ ملفك المهني" subtitle="عرّف العملاء بخبرتك وأعمالك" />

      {/* Profile photo */}
      <View className="items-center">
        <Pressable
          onPress={choosePhoto}
          accessibilityRole="button"
          accessibilityLabel={p.photoUri ? 'تغيير صورة الملف' : 'إضافة صورة الملف'}
          className="active:opacity-85">
          <View
            className="h-[112px] w-[112px] items-center justify-center overflow-hidden rounded-full"
            style={{ backgroundColor: colors.ob.tealSoft, borderWidth: 1, borderColor: colors.ob.border }}>
            {p.photoUri ? (
              <Image source={{ uri: p.photoUri }} style={{ width: 112, height: 112 }} contentFit="cover" />
            ) : (
              <Icon ios="person.fill" material="person" size={56} color={colors.ob.muted} />
            )}
          </View>
          <View
            className="absolute bottom-0 left-1 h-[34px] w-[34px] items-center justify-center rounded-full"
            style={{ backgroundColor: colors.ob.terracotta, borderWidth: 2, borderColor: colors.ob.sand }}>
            <Icon ios="camera.fill" material="photo_camera" size={16} color="#FFFFFF" />
          </View>
        </Pressable>
        {p.photoUri ? (
          <Pressable onPress={() => update('profile', { photoUri: null })} hitSlop={8} accessibilityRole="button" className="mt-2">
            <Text className="font-tajawal-bold text-[13px] text-ob-muted">إزالة الصورة</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Bio */}
      <SectionLabel>نبذة عنك</SectionLabel>
      <View
        className="rounded-[16px] border px-4 pb-2 pt-3"
        style={{
          borderColor: errors.bio ? colors.ob.danger : colors.ob.border,
          backgroundColor: colors.ob.card,
          boxShadow: '0px 2px 8px rgba(120, 84, 40, 0.07)',
        }}>
        <TextInput
          value={p.bio}
          onChangeText={(v) => update('profile', { bio: v })}
          multiline
          maxLength={BIO_MAX}
          placeholder="اكتب نبذة قصيرة عنك وعن خبرتك…"
          placeholderTextColor={colors.ob.muted}
          accessibilityLabel="نبذة عنك"
          accessibilityHint={`${BIO_MAX} حرف كحد أقصى`}
          className="min-h-[96px] p-0 font-tajawal-medium text-[15px] leading-[24px] text-ob-text"
          style={[{ textAlign: 'right', writingDirection: 'rtl', textAlignVertical: 'top' }, inputReset]}
        />
        <Text
          accessibilityLiveRegion="polite"
          className="mt-1 text-left font-tajawal-medium text-[12.5px]"
          style={{ color: errors.bio ? colors.ob.danger : colors.ob.muted, writingDirection: 'ltr' }}>
          {`${bioLength}/${BIO_MAX}`}
        </Text>
      </View>
      {errors.bio ? (
        <Text accessibilityRole="alert" className="mt-1.5 px-2 text-right font-tajawal-medium text-[13px] text-ob-danger">
          {errors.bio}
        </Text>
      ) : null}

      {/* Portfolio */}
      <SectionLabel>{`معرض الأعمال (${p.portfolio.length}/${MAX_PORTFOLIO})`}</SectionLabel>
      <View className="gap-3">
        {rows.map((row, r) => (
          <View key={r} className="flex-row-reverse gap-3">
            {row.map((uri, i) =>
              uri ? (
                <View key={uri} className="aspect-square flex-1 overflow-hidden rounded-[14px]">
                  <Image source={{ uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  <Pressable
                    onPress={() => removePortfolio(uri)}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel={`حذف الصورة ${r * COLUMNS + i + 1}`}
                    className="absolute left-1.5 top-1.5 h-[26px] w-[26px] items-center justify-center rounded-full bg-black/55">
                    <Icon ios="xmark" material="close" size={14} color="#FFFFFF" />
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  key={`empty-${r}-${i}`}
                  onPress={addPortfolio}
                  accessibilityRole="button"
                  accessibilityLabel="إضافة صور أعمال"
                  className="aspect-square flex-1 items-center justify-center rounded-[14px] border border-dashed active:opacity-75"
                  style={{ borderColor: colors.divider, backgroundColor: colors.ob.card }}>
                  <Icon ios="plus" material="add" size={24} color={colors.ob.muted} />
                </Pressable>
              ),
            )}
          </View>
        ))}
      </View>
      <Text className="mt-3 px-1 text-right font-tajawal text-[12.5px] leading-[20px] text-ob-muted">
        الصور محفوظة على جهازك فقط حالياً، وستُضاف إلى ملفك العام عند تفعيل رفع الصور.
      </Text>
    </OnboardingScreen>
  );
}
