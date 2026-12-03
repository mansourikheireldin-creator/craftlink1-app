import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen, CLIENT_MAX_WIDTH } from '@/components/directory/client-screen';
import { CatalogState } from '@/components/onboarding/catalog-state';
import { CommuneField } from '@/components/onboarding/commune-field';
import { CraftTile, SectionLabel, SegmentedChoice } from '@/components/onboarding/craftsman-controls';
import { Icon } from '@/components/onboarding/icon';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import { useLoad } from '@/lib/directory';
import {
  createJob,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  jobFieldMessage,
  MAX_JOB_PHOTOS,
  type JobUrgency,
} from '@/lib/jobs';
import { describeSaveError } from '@/lib/onboarding/errors';
import { fetchCatalog } from '@/lib/onboarding/onboarding-api';
import { type ImageRef, reportUploadFailure, uploadImages, UploadError, withDevCode } from '@/lib/uploads';

const COLUMNS = 3;
const GAP = 10;
const UPLOAD_FAILED = 'تعذّر رفع الصور. تحقّق من اتصالك وحاول مرة أخرى.';
const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });
const URGENCY: { value: JobUrgency; label: string }[] = [
  { value: 'normal', label: 'عادي' },
  { value: 'urgent', label: 'مستعجل' },
];

const back = () => (router.canGoBack() ? router.back() : router.replace('/requests'));

/** Phase 6: the client posts a request — craft, commune, description, urgency and up to 5 photos. */
export default function NewJobScreen() {
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const catalog = useLoad('catalog', fetchCatalog);

  const [craft, setCraft] = useState<string | null>(null);
  const [commune, setCommune] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [urgency, setUrgency] = useState<JobUrgency>('normal');
  const [photos, setPhotos] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Local URI → uploaded reference, so a retry doesn't upload the same photo twice. */
  const uploaded = useRef(new Map<string, ImageRef>());

  const length = [...description.trim()].length;
  const valid = !!craft && !!commune && length >= DESCRIPTION_MIN && length <= DESCRIPTION_MAX;
  const tile = (Math.min(width, CLIENT_MAX_WIDTH) - 40 - GAP * (COLUMNS - 1)) / COLUMNS;
  const crafts = catalog.data?.crafts ?? [];
  const rows: (typeof crafts)[] = [];
  for (let i = 0; i < crafts.length; i += COLUMNS) rows.push(crafts.slice(i, i + COLUMNS));

  const clearField = (field: string) => {
    if (fieldErrors[field]) setFieldErrors(({ [field]: _removed, ...rest }) => rest);
  };

  const addPhotos = async () => {
    const room = MAX_JOB_PHOTOS - photos.length;
    if (room <= 0) return;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: room > 1,
        selectionLimit: room,
        quality: 0.8,
      });
      if (!result.canceled) setPhotos((list) => [...list, ...result.assets.map((a) => a.uri)].slice(0, MAX_JOB_PHOTOS));
    } catch (err) {
      Sentry.captureException(err, { tags: { area: 'new_job', action: 'pick_photos' } });
    }
  };

  const submit = async () => {
    if (saving || !valid || !craft || !commune) return;
    setSaving(true);
    setBanner(null);
    try {
      const pending = photos.filter((uri) => !uploaded.current.has(uri));
      const refs = await uploadImages(await getToken(), pending);
      pending.forEach((uri, i) => uploaded.current.set(uri, refs[i]));

      await createJob(await getToken(), {
        craftSlug: craft,
        communeSlug: commune,
        description: description.trim(),
        urgency,
        location: null,
        photos: photos.map((uri) => uploaded.current.get(uri)!),
      });
      back();
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 422 && err.fields.length) {
        setFieldErrors(Object.fromEntries(err.fields.map((f) => [f.field, jobFieldMessage(f.field, f.code)])));
      } else if (
        err instanceof UploadError ||
        (err instanceof ApiRequestError && (err.code === 'uploads_unavailable' || err.code === 'invalid_upload'))
      ) {
        setBanner(withDevCode(UPLOAD_FAILED, reportUploadFailure(err, 'new_job')));
      } else {
        setBanner(describeSaveError(err, 'new_job'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <ClientScreen title="طلب خدمة جديد" onBack={back}>
      <ScrollView contentContainerClassName="px-5 pb-6" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {!catalog.data ? (
          <CatalogState status={catalog.error ? 'error' : 'loading'} onRetry={catalog.reload} />
        ) : (
          <>
            <SectionLabel>ما الخدمة التي تحتاجها؟</SectionLabel>
            <View accessibilityRole="radiogroup" accessibilityLabel="الحرفة" className="gap-3">
              {rows.map((row, r) => (
                <View key={r} className="flex-row-reverse gap-3">
                  {row.map((c) => (
                    <CraftTile
                      key={c.slug}
                      slug={c.slug}
                      icon={c.icon}
                      label={c.nameAr}
                      selected={craft === c.slug}
                      onPress={() => {
                        setCraft(c.slug);
                        clearField('craftSlug');
                      }}
                    />
                  ))}
                  {Array.from({ length: COLUMNS - row.length }, (_, i) => (
                    <View key={`pad-${i}`} className="flex-1" />
                  ))}
                </View>
              ))}
            </View>
            {fieldErrors.craftSlug ? (
              <Text accessibilityRole="alert" className="mt-2 px-1 text-right font-tajawal-medium text-[13px] text-ob-danger">
                {fieldErrors.craftSlug}
              </Text>
            ) : null}

            <SectionLabel>أين؟</SectionLabel>
            <CommuneField
              label="البلدية"
              value={commune}
              onChange={(slug) => {
                setCommune(slug);
                clearField('communeSlug');
              }}
              communes={catalog.data.communes}
              error={fieldErrors.communeSlug}
            />

            <SectionLabel>صف ما تحتاجه</SectionLabel>
            <View
              className="rounded-[14px] border bg-ob-card px-4 pb-2 pt-3"
              style={{ borderColor: fieldErrors.description || length > DESCRIPTION_MAX ? colors.ob.danger : colors.ob.border }}>
              <TextInput
                value={description}
                onChangeText={(v) => {
                  setDescription(v);
                  clearField('description');
                }}
                multiline
                placeholder="مثال: تسرب ماء تحت مغسلة المطبخ، أحتاج سباكاً لإصلاحه."
                placeholderTextColor={colors.ob.muted}
                accessibilityLabel="وصف الطلب"
                className="min-h-[110px] text-right font-tajawal text-[15px] leading-[24px] text-ob-text"
                style={[inputReset, { textAlignVertical: 'top' }]}
              />
              <Text
                className={`text-left font-tajawal text-[12.5px] ${length > DESCRIPTION_MAX ? 'text-ob-danger' : 'text-ob-muted'}`}>
                {`⁦${length}/${DESCRIPTION_MAX}⁩`}
              </Text>
            </View>
            {fieldErrors.description ? (
              <Text accessibilityRole="alert" className="mt-2 px-1 text-right font-tajawal-medium text-[13px] text-ob-danger">
                {fieldErrors.description}
              </Text>
            ) : length > 0 && length < DESCRIPTION_MIN ? (
              <Text className="mt-2 px-1 text-right font-tajawal text-[13px] text-ob-muted">
                {`اكتب ${DESCRIPTION_MIN} أحرف على الأقل`}
              </Text>
            ) : null}

            <View className="mt-5">
              <SegmentedChoice label="مدى الاستعجال" options={URGENCY} value={urgency} onChange={setUrgency} />
            </View>

            <View className="mb-2 mt-6 flex-row-reverse items-center justify-between">
              <Text className="font-tajawal-bold text-[16px] text-ob-text">صور (اختياري)</Text>
              <Text className="font-tajawal text-[13px] text-ob-muted">{`⁦${photos.length}/${MAX_JOB_PHOTOS}⁩`}</Text>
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
              {photos.length < MAX_JOB_PHOTOS ? (
                <Pressable
                  onPress={addPhotos}
                  accessibilityRole="button"
                  accessibilityLabel="إضافة صور"
                  className="items-center justify-center rounded-[12px] border border-dashed active:opacity-70"
                  style={{ width: tile, height: tile, borderColor: colors.ob.teal }}>
                  <Icon ios="plus" material="add" size={26} />
                </Pressable>
              ) : null}
            </View>
          </>
        )}
      </ScrollView>

      <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        <ErrorBanner message={banner} />
        <OnboardingButton label="نشر الطلب" onPress={submit} loading={saving} disabled={!catalog.data || !valid} />
      </View>
    </ClientScreen>
  );
}
