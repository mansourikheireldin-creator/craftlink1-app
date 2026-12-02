import { useAuth } from '@clerk/expo';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen } from '@/components/directory/client-screen';
import { Stars } from '@/components/directory/stars';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { SectionLabel } from '@/components/onboarding/craftsman-controls';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import {
  fetchCraftsmanJob,
  formatDzd,
  markDoneAsCraftsman,
  OFFER_MESSAGE_MAX,
  OFFER_STATUS_LABELS,
  PRICE_MAX,
  sendOffer,
  withdrawOffer,
  type CraftsmanJobDetail,
} from '@/lib/craftsman-jobs';
import { useLoad } from '@/lib/directory';
import { imageUrl } from '@/lib/image-url';
import { describeSaveError } from '@/lib/onboarding/errors';

const PHOTO = 220;
const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });
const CLOSED = 'لم يعد العميل يستقبل عروضاً على هذا الطلب.';

const back = () => (router.canGoBack() ? router.back() : router.replace('/craftsman/requests'));

/** Digits only (Arabic-Indic digits converted), as a whole number of dinars. */
function parsePrice(text: string): number | null {
  const digits = text.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g, '');
  return digits ? Number(digits) : null;
}

function OfferForm({ job, onSaved }: { job: CraftsmanJobDetail; onSaved: (job: CraftsmanJobDetail) => void }) {
  const { getToken } = useAuth();
  const insets = useSafeAreaInsets();
  const editable = job.myOffer?.status !== 'pending' ? null : job.myOffer;
  const [price, setPrice] = useState(editable ? String(editable.priceDzd) : '');
  const [message, setMessage] = useState(editable?.message ?? '');
  const [busy, setBusy] = useState<'send' | 'withdraw' | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const amount = parsePrice(price);
  const messageLength = [...message.trim()].length;
  const valid = amount !== null && amount >= 1 && amount <= PRICE_MAX && messageLength >= 1 && messageLength <= OFFER_MESSAGE_MAX;

  const run = async (kind: 'send' | 'withdraw') => {
    if (busy) return;
    setBusy(kind);
    setBanner(null);
    try {
      const token = await getToken();
      const next =
        kind === 'send' ? await sendOffer(token, job.id, { priceDzd: amount!, message: message.trim() }) : await withdrawOffer(token, job.id);
      onSaved(next);
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === 'offers_closed') setBanner(CLOSED);
      else if (err instanceof ApiRequestError && err.status === 422) setBanner('تحقّق من السعر والرسالة وحاول مرة أخرى.');
      else setBanner(describeSaveError(err, kind === 'send' ? 'send_offer' : 'withdraw_offer'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={{ paddingBottom: Math.max(insets.bottom, 16) }}>
      <SectionLabel>{job.myOffer?.status === 'pending' ? 'عرضك' : 'أرسل عرضك'}</SectionLabel>
      <View className="flex-row-reverse items-center rounded-[14px] border bg-ob-card px-4" style={{ borderColor: colors.ob.border }}>
        <TextInput
          value={price}
          onChangeText={setPrice}
          keyboardType="number-pad"
          placeholder="السعر التقديري"
          placeholderTextColor={colors.ob.muted}
          accessibilityLabel="السعر التقديري بالدينار"
          maxLength={9}
          className="h-[52px] flex-1 text-right font-tajawal-bold text-[16px] text-ob-text"
          style={inputReset}
        />
        <Text className="font-tajawal-bold text-[15px] text-ob-muted">د.ج</Text>
      </View>
      <View className="mt-3 rounded-[14px] border bg-ob-card px-4 pb-2 pt-3" style={{ borderColor: colors.ob.border }}>
        <TextInput
          value={message}
          onChangeText={setMessage}
          multiline
          placeholder="مثال: أستطيع المجيء غداً صباحاً، السعر يشمل قطع الغيار."
          placeholderTextColor={colors.ob.muted}
          accessibilityLabel="رسالتك للعميل"
          className="min-h-[90px] text-right font-tajawal text-[15px] leading-[24px] text-ob-text"
          style={[inputReset, { textAlignVertical: 'top' }]}
        />
        <Text className={`text-left font-tajawal text-[12.5px] ${messageLength > OFFER_MESSAGE_MAX ? 'text-ob-danger' : 'text-ob-muted'}`}>
          {`⁦${messageLength}/${OFFER_MESSAGE_MAX}⁩`}
        </Text>
      </View>

      <View className="mt-4 gap-2">
        <ErrorBanner message={banner} />
        <OnboardingButton
          label={job.myOffer?.status === 'pending' ? 'تحديث العرض' : 'إرسال العرض'}
          onPress={() => run('send')}
          loading={busy === 'send'}
          disabled={!valid || busy !== null}
        />
        {job.myOffer?.status === 'pending' ? (
          <Pressable onPress={() => run('withdraw')} disabled={busy !== null} accessibilityRole="button" className="self-center py-2">
            <Text className="font-tajawal-bold text-[14px] text-ob-danger">{busy === 'withdraw' ? 'جارٍ السحب…' : 'سحب العرض'}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** Phase 8 on the craftsman's accepted offer: mark done / confirm, then the client's rating. */
function CraftsmanCompletion({ job, onSaved }: { job: CraftsmanJobDetail; onSaved: (job: CraftsmanJobDetail) => void }) {
  const { getToken } = useAuth();
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const offer = job.myOffer!;

  const done = async () => {
    if (busy) return;
    setBusy(true);
    setBanner(null);
    try {
      onSaved(await markDoneAsCraftsman(await getToken(), offer.id));
    } catch (err) {
      setBanner(describeSaveError(err, 'mark_done'));
    } finally {
      setBusy(false);
    }
  };

  let body;
  if (offer.completedAt) {
    body = offer.reviewRating ? (
      <View className="flex-row-reverse items-center gap-2">
        <Text className="font-tajawal-bold text-[14px] text-ob-text">تقييم العميل:</Text>
        <Stars value={offer.reviewRating} />
      </View>
    ) : (
      <Text className="text-right font-tajawal-medium text-[13.5px] text-ob-muted">اكتمل العمل. بانتظار تقييم العميل.</Text>
    );
  } else if (offer.doneRequestedBy === 'craftsman') {
    body = <Text className="text-right font-tajawal-medium text-[13.5px] text-ob-muted">بانتظار تأكيد العميل لإنهاء العمل.</Text>;
  } else {
    const confirm = offer.doneRequestedBy === 'client';
    body = (
      <View className="gap-2">
        {confirm ? (
          <Text className="text-right font-tajawal-medium text-[13.5px] text-ob-text">أعلن العميل أن العمل انتهى. هل تؤكد ذلك؟</Text>
        ) : null}
        <OnboardingButton label={confirm ? 'تأكيد إنهاء العمل' : 'تم إنجاز العمل'} onPress={done} loading={busy} />
      </View>
    );
  }

  return (
    <View className="mt-4 gap-2">
      <ErrorBanner message={banner} />
      {body}
    </View>
  );
}

/** Phase 6: one client request, as a craftsman sees it, with the offer form. */
export default function CraftsmanJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const loaded = useLoad(id ? `craftsman-job-${id}` : null, (token) => fetchCraftsmanJob(token, id!));
  const [updated, setUpdated] = useState<CraftsmanJobDetail | null>(null);
  const job = updated ?? loaded.data;

  if (!job) {
    return (
      <ClientScreen title="تفاصيل الطلب" onBack={back}>
        {loaded.error ? (
          <EmptyState
            {...(loaded.error instanceof ApiRequestError && loaded.error.status === 404
              ? { icon: LOAD_ERROR.icon, title: 'الطلب غير متاح', message: 'ربما أُغلق الطلب أو لم يعد ضمن حرفتك وبلدياتك.' }
              : LOAD_ERROR)}
            action={{ label: 'رجوع', onPress: back }}
          />
        ) : (
          <LoadingRow />
        )}
      </ClientScreen>
    );
  }

  const offer = job.myOffer;
  const final = offer && (offer.status === 'accepted' || offer.status === 'declined');
  const date = new Date(job.createdAt).toLocaleDateString('ar-DZ', { day: 'numeric', month: 'long' });

  return (
    <ClientScreen title="تفاصيل الطلب" onBack={back}>
      <ScrollView contentContainerClassName="px-5 pb-6" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {job.photos.length ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-3 py-3" style={{ direction: 'rtl' }}>
            {job.photos.map((path) => (
              <Image
                key={path}
                source={{ uri: imageUrl(path, PHOTO, PHOTO) ?? '' }}
                style={{ width: PHOTO, height: PHOTO, borderRadius: 14 }}
                contentFit="cover"
              />
            ))}
          </ScrollView>
        ) : null}

        <View className="mt-3 flex-row-reverse items-center gap-2">
          <Text className="flex-1 text-right font-tajawal-extrabold text-[20px] text-ob-text">
            {job.craft.nameAr} · {job.commune.nameAr}
          </Text>
          {job.urgency === 'urgent' ? (
            <Text className="rounded-full bg-ob-terracotta px-2.5 py-0.5 font-tajawal-bold text-[12px] text-white">مستعجل</Text>
          ) : null}
        </View>
        <Text className="mt-1 text-right font-tajawal text-[13px] text-ob-muted">
          {job.clientFirstName ? `${job.clientFirstName} · ` : ''}
          {date}
        </Text>
        <Text className="mt-3 text-right font-tajawal text-[15.5px] leading-[26px] text-ob-text">{job.description}</Text>
        <Pressable
          onPress={() => router.push({ pathname: '/report', params: { type: 'job', id: job.id } })}
          accessibilityRole="button"
          hitSlop={8}
          className="mt-2 self-start">
          <Text className="font-tajawal-medium text-[12.5px] text-ob-muted">إبلاغ عن الطلب</Text>
        </Pressable>

        {offer && offer.status !== 'pending' ? (
          <View className="mt-5 rounded-[14px] bg-ob-tealSoft px-4 py-3">
            <Text className="text-right font-tajawal-bold text-[15px] text-ob-teal">{OFFER_STATUS_LABELS[offer.status]}</Text>
            <Text className="mt-1 text-right font-tajawal text-[14px] text-ob-text">
              {formatDzd(offer.priceDzd)} · {offer.message}
            </Text>
          </View>
        ) : null}

        {offer?.status === 'accepted' ? <CraftsmanCompletion job={job} onSaved={setUpdated} /> : null}

        {final ? null : job.acceptingOffers ? (
          <OfferForm key={offer?.status ?? 'new'} job={job} onSaved={setUpdated} />
        ) : (
          <Text className="mt-5 text-right font-tajawal-medium text-[14px] text-ob-muted">{CLOSED}</Text>
        )}
      </ScrollView>
    </ClientScreen>
  );
}
