import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen, CLIENT_MAX_WIDTH } from '@/components/directory/client-screen';
import { Icon } from '@/components/onboarding/icon';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import { imageUrl } from '@/lib/image-url';
import { describeSaveError } from '@/lib/onboarding/errors';
import { type ImageRef, reportUploadFailure, uploadImages, UploadError, withDevCode } from '@/lib/uploads';

const BIO_MAX = 300;
const MAX_PORTFOLIO = 6;
const COLUMNS = 3;
const GAP = 10;
const PHOTO_SIZE = 112;
const UPLOAD_FAILED = 'تعذّر رفع الصور. تحقّق من اتصالك وحاول مرة أخرى.';
const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });

/** A photo already on ImageKit, or one just picked on the device (uploaded on save). */
type Pic = { kind: 'remote'; ref: ImageRef } | { kind: 'local'; uri: string };

const picKey = (p: Pic) => (p.kind === 'remote' ? p.ref.fileId : p.uri);

function picSource(p: Pic, size: number) {
  return { uri: p.kind === 'local' ? p.uri : (imageUrl(p.ref.filePath, size, size) ?? '') };
}

async function pickImages(limit: number, square: boolean): Promise<string[]> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    allowsEditing: square,
    aspect: [1, 1],
    quality: 0.8,
  });
  return result.canceled ? [] : result.assets.slice(0, limit).map((a) => a.uri);
}

/** Phase 5: edit the professional profile — photo, bio and portfolio — after onboarding. */
export default function EditProfessionalProfileScreen() {
  const { state, saveProfessional } = useOnboarding();
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const c = state?.craftsman;

  const [bio, setBio] = useState(c?.bio ?? '');
  const [photo, setPhoto] = useState<Pic | null>(c?.photo ? { kind: 'remote', ref: c.photo } : null);
  const [portfolio, setPortfolio] = useState<Pic[]>((c?.portfolio ?? []).map((ref) => ({ kind: 'remote', ref })));
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  /** Local URI → uploaded reference, so a retry doesn't upload the same photo twice. */
  const uploaded = useRef(new Map<string, ImageRef>());

  const bioLength = [...bio.trim()].length;
  const bioTooLong = bioLength > BIO_MAX;
  const tile = (Math.min(width, CLIENT_MAX_WIDTH) - 40 - GAP * (COLUMNS - 1)) / COLUMNS;

  const choosePhoto = async () => {
    try {
      const [uri] = await pickImages(1, true);
      if (uri) setPhoto({ kind: 'local', uri });
    } catch (err) {
      Sentry.captureException(err, { tags: { area: 'edit_profile', action: 'pick_photo' } });
    }
  };

  const addPortfolio = async () => {
    const room = MAX_PORTFOLIO - portfolio.length;
    if (room <= 0) return;
    try {
      const uris = await pickImages(room, false);
      if (uris.length) {
        setPortfolio((list) => [...list, ...uris.map((uri): Pic => ({ kind: 'local', uri }))].slice(0, MAX_PORTFOLIO));
      }
    } catch (err) {
      Sentry.captureException(err, { tags: { area: 'edit_profile', action: 'pick_portfolio' } });
    }
  };

  const save = async () => {
    if (saving || bioTooLong) return;
    setSaving(true);
    setBanner(null);
    try {
      const all = [...(photo ? [photo] : []), ...portfolio];
      const pending = all.flatMap((p) => (p.kind === 'local' && !uploaded.current.has(p.uri) ? [p.uri] : []));
      const refs = await uploadImages(await getToken(), pending);
      pending.forEach((uri, i) => uploaded.current.set(uri, refs[i]));
      const toRef = (p: Pic): ImageRef => (p.kind === 'remote' ? p.ref : uploaded.current.get(p.uri)!);

      await saveProfessional({
        bio: bio.trim() || null,
        photo: photo ? toRef(photo) : null,
        portfolio: portfolio.map(toRef),
      });
      router.back();
    } catch (err) {
      if (
        err instanceof UploadError ||
        (err instanceof ApiRequestError && (err.code === 'uploads_unavailable' || err.code === 'invalid_upload'))
      ) {
        setBanner(withDevCode(UPLOAD_FAILED, reportUploadFailure(err, 'edit_profile')));
      } else {
        setBanner(withDevCode(describeSaveError(err, 'craftsman_profile'), reportUploadFailure(err, 'edit_profile')));
      }
    } finally {
      setSaving(false);
    }
  };

  const slots: (Pic | null)[] = [...portfolio, ...(portfolio.length < MAX_PORTFOLIO ? [null] : [])];

  return (
    <ClientScreen title="تعديل الملف المهني" onBack={() => (router.canGoBack() ? router.back() : router.replace('/craftsman'))}>
      <ScrollView contentContainerClassName="px-5 pb-6" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Profile photo */}
        <View className="items-center gap-2 py-4">
          <Pressable
            onPress={choosePhoto}
            accessibilityRole="button"
            accessibilityLabel={photo ? 'تغيير صورة الملف' : 'إضافة صورة الملف'}
            className="active:opacity-80">
            {photo ? (
              <Image
                source={picSource(photo, PHOTO_SIZE)}
                style={{ width: PHOTO_SIZE, height: PHOTO_SIZE, borderRadius: PHOTO_SIZE / 2 }}
                contentFit="cover"
              />
            ) : (
              <View className="items-center justify-center rounded-full bg-ob-tealSoft" style={{ width: PHOTO_SIZE, height: PHOTO_SIZE }}>
                <Icon ios="person.fill" material="person" size={52} />
              </View>
            )}
            <View
              className="absolute bottom-1 left-1 h-[34px] w-[34px] items-center justify-center rounded-full bg-ob-terracotta"
              style={{ borderWidth: 2, borderColor: colors.ob.sand }}>
              <Icon ios="camera.fill" material="photo_camera" size={16} color="#FFFFFF" />
            </View>
          </Pressable>
          {photo ? (
            <Pressable onPress={() => setPhoto(null)} hitSlop={8} accessibilityRole="button">
              <Text className="font-tajawal-medium text-[13.5px] text-ob-danger">إزالة الصورة</Text>
            </Pressable>
          ) : (
            <Text className="font-tajawal text-[13.5px] text-ob-muted">أضف صورة واضحة لوجهك</Text>
          )}
        </View>

        {/* Bio */}
        <Text className="mb-2 text-right font-tajawal-bold text-[16px] text-ob-text">نبذة عنك</Text>
        <View
          className="rounded-[14px] border bg-ob-card px-4 pb-2 pt-3"
          style={{ borderColor: bioTooLong ? colors.ob.danger : colors.ob.border }}>
          <TextInput
            value={bio}
            onChangeText={setBio}
            multiline
            placeholder="مثال: كهربائي منازل منذ 10 سنوات، أعمل في بومرداس وضواحيها."
            placeholderTextColor={colors.ob.muted}
            accessibilityLabel="نبذة عنك"
            className="min-h-[96px] text-right font-tajawal text-[15px] leading-[24px] text-ob-text"
            style={[inputReset, { textAlignVertical: 'top' }]}
          />
          <Text className={`text-left font-tajawal text-[12.5px] ${bioTooLong ? 'text-ob-danger' : 'text-ob-muted'}`}>
            {`⁦${bioLength}/${BIO_MAX}⁩`}
          </Text>
        </View>

        {/* Portfolio */}
        <View className="mb-2 mt-6 flex-row-reverse items-center justify-between">
          <Text className="font-tajawal-bold text-[16px] text-ob-text">صور من أعمالك</Text>
          <Text className="font-tajawal text-[13px] text-ob-muted">{`⁦${portfolio.length}/${MAX_PORTFOLIO}⁩`}</Text>
        </View>
        <View className="flex-row-reverse flex-wrap" style={{ gap: GAP }}>
          {slots.map((p) =>
            p ? (
              <View key={picKey(p)} style={{ width: tile, height: tile }}>
                <Image source={picSource(p, tile)} style={{ width: tile, height: tile, borderRadius: 12 }} contentFit="cover" />
                <Pressable
                  onPress={() => setPortfolio((list) => list.filter((x) => picKey(x) !== picKey(p)))}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel="حذف الصورة"
                  className="absolute right-1.5 top-1.5 h-[26px] w-[26px] items-center justify-center rounded-full bg-black/55">
                  <Icon ios="xmark" material="close" size={13} color="#FFFFFF" />
                </Pressable>
              </View>
            ) : (
              <Pressable
                key="add"
                onPress={addPortfolio}
                accessibilityRole="button"
                accessibilityLabel="إضافة صور من أعمالك"
                className="items-center justify-center rounded-[12px] border border-dashed active:opacity-70"
                style={{ width: tile, height: tile, borderColor: colors.ob.teal }}>
                <Icon ios="plus" material="add" size={26} />
              </Pressable>
            ),
          )}
        </View>
      </ScrollView>

      <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        <ErrorBanner message={banner} />
        <OnboardingButton label="حفظ" onPress={save} loading={saving} disabled={bioTooLong || !c} />
      </View>
    </ClientScreen>
  );
}
