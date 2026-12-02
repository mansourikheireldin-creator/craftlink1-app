import { useAuth } from '@clerk/expo';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { useStartChat } from '@/components/chat/use-start-chat';
import { Avatar } from '@/components/directory/avatar';
import { ClientScreen } from '@/components/directory/client-screen';
import { StarPicker, Stars } from '@/components/directory/stars';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { SectionLabel } from '@/components/onboarding/craftsman-controls';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import { formatDzd } from '@/lib/craftsman-jobs';
import { useLoad } from '@/lib/directory';
import { imageUrl } from '@/lib/image-url';
import {
  acceptOffer,
  cancelJob,
  fetchMyJob,
  JOB_STATUS_LABELS,
  markDoneAsClient,
  REVIEW_COMMENT_MAX,
  sendReview,
  type JobOffer,
  type MyJobDetail,
} from '@/lib/jobs';
import { describeSaveError } from '@/lib/onboarding/errors';

const PHOTO = 200;
const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });
const back = () => (router.canGoBack() ? router.back() : router.replace('/requests'));

function Button({
  label,
  onPress,
  tone,
  disabled,
}: {
  label: string;
  onPress: () => void;
  tone: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
}) {
  const styles = {
    primary: 'bg-ob-teal',
    secondary: 'border border-ob-teal bg-ob-card',
    danger: 'border border-ob-danger bg-ob-card',
  }[tone];
  const text = { primary: 'text-white', secondary: 'text-ob-teal', danger: 'text-ob-danger' }[tone];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      className={`min-h-[44px] items-center justify-center rounded-[12px] px-3 active:opacity-80 ${styles} ${disabled ? 'opacity-50' : ''}`}>
      <Text className={`text-center font-tajawal-bold text-[14.5px] ${text}`}>{label}</Text>
    </Pressable>
  );
}

/** Phase 8 on an accepted offer: mark done / confirm, then the client's review. */
function Completion({
  offer,
  busy,
  onDone,
  onReview,
}: {
  offer: JobOffer;
  busy: boolean;
  onDone: () => void;
  onReview: (rating: number, comment: string | null) => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  if (offer.review) {
    return (
      <View className="gap-1 rounded-[12px] bg-ob-sand px-3 py-2.5">
        <Stars value={offer.review.rating} />
        {offer.review.comment ? (
          <Text className="text-right font-tajawal text-[14px] leading-[22px] text-ob-text">{offer.review.comment}</Text>
        ) : null}
      </View>
    );
  }
  if (offer.completedAt) {
    const length = [...comment.trim()].length;
    return (
      <View className="gap-2 rounded-[12px] bg-ob-sand px-3 py-3">
        <Text className="text-center font-tajawal-bold text-[14.5px] text-ob-text">كيف كان العمل؟</Text>
        <StarPicker value={rating} onChange={setRating} />
        <TextInput
          value={comment}
          onChangeText={setComment}
          multiline
          placeholder="اكتب رأيك (اختياري)"
          placeholderTextColor={colors.ob.muted}
          accessibilityLabel="رأيك في العمل"
          maxLength={REVIEW_COMMENT_MAX}
          className="min-h-[70px] rounded-[10px] bg-ob-card px-3 py-2 text-right font-tajawal text-[14.5px] text-ob-text"
          style={[inputReset, { textAlignVertical: 'top' }]}
        />
        <Button
          label="إرسال التقييم"
          tone="primary"
          disabled={busy || rating === 0 || length > REVIEW_COMMENT_MAX}
          onPress={() => onReview(rating, comment.trim() || null)}
        />
      </View>
    );
  }
  if (offer.doneRequestedBy === 'client') {
    return <Text className="text-right font-tajawal-medium text-[13.5px] text-ob-muted">بانتظار تأكيد الحرفي لإنهاء العمل.</Text>;
  }
  if (offer.doneRequestedBy === 'craftsman') {
    return (
      <View className="gap-2">
        <Text className="text-right font-tajawal-medium text-[13.5px] text-ob-text">أعلن الحرفي أنه أنهى العمل. هل تؤكد ذلك؟</Text>
        <Button label="تأكيد إنهاء العمل" tone="primary" disabled={busy} onPress={onDone} />
      </View>
    );
  }
  return <Button label="تم إنجاز العمل" tone="primary" disabled={busy} onPress={onDone} />;
}

function OfferCard({
  offer,
  jobId,
  canAccept,
  busy,
  onAccept,
  onDone,
  onReview,
}: {
  offer: JobOffer;
  jobId: string;
  canAccept: boolean;
  busy: boolean;
  onAccept: (closeOthers: boolean) => void;
  onDone: () => void;
  onReview: (rating: number, comment: string | null) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  const chat = useStartChat();
  const c = offer.craftsman;
  const accepted = offer.status === 'accepted';
  return (
    <View
      className="gap-3 rounded-[16px] border bg-ob-card p-4"
      style={{ borderColor: accepted ? colors.ob.teal : colors.ob.border }}>
      <Pressable
        onPress={() => router.push({ pathname: '/craftsmen/[id]', params: { id: c.id } })}
        accessibilityRole="link"
        accessibilityLabel={`ملف ${c.firstName} ${c.lastName}`}
        className="flex-row-reverse items-center gap-3">
        <Avatar path={c.photoPath} firstName={c.firstName} lastName={c.lastName} size={48} />
        <View className="flex-1">
          <Text className="text-right font-tajawal-bold text-[15.5px] text-ob-text">
            {c.firstName} {c.lastName}
          </Text>
          {c.craftAr ? <Text className="text-right font-tajawal text-[13px] text-ob-teal">{c.craftAr}</Text> : null}
        </View>
        <Text className="font-tajawal-extrabold text-[17px] text-ob-text">{formatDzd(offer.priceDzd)}</Text>
      </Pressable>
      <Text className="text-right font-tajawal text-[14.5px] leading-[23px] text-ob-text">{offer.message}</Text>

      {accepted ? (
        <View className="gap-2">
          <Text className="text-right font-tajawal-bold text-[14px] text-ob-teal">
            {offer.completedAt ? '✓ اكتمل العمل' : '✓ قبلت هذا العرض'}
          </Text>
          <Completion offer={offer} busy={busy} onDone={onDone} onReview={onReview} />
          <Button
            label={chat.busy ? 'جارٍ الفتح…' : 'مراسلة الحرفي'}
            tone="secondary"
            disabled={chat.busy}
            onPress={() => chat.start(c.id, jobId)}
          />
          {chat.error ? <Text className="text-right font-tajawal-medium text-[12.5px] text-ob-danger">{chat.error}</Text> : null}
        </View>
      ) : canAccept ? (
        choosing ? (
          <View className="gap-2">
            <Text className="text-right font-tajawal-medium text-[13.5px] text-ob-muted">
              هل تريد إغلاق الطلب أمام العروض الأخرى؟
            </Text>
            <Button label="قبول وإغلاق باقي العروض" tone="primary" disabled={busy} onPress={() => onAccept(true)} />
            <Button label="قبول مع إبقاء العروض مفتوحة" tone="secondary" disabled={busy} onPress={() => onAccept(false)} />
            <Pressable onPress={() => setChoosing(false)} disabled={busy} accessibilityRole="button" className="self-center py-1">
              <Text className="font-tajawal-bold text-[13.5px] text-ob-muted">رجوع</Text>
            </Pressable>
          </View>
        ) : (
          <Button label="قبول العرض" tone="primary" disabled={busy} onPress={() => setChoosing(true)} />
        )
      ) : null}
    </View>
  );
}

/** Phase 6: the client's request with its offers — accept one or more, or cancel the request. */
export default function MyJobScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { getToken } = useAuth();
  const loaded = useLoad(id ? `my-job-${id}` : null, (token) => fetchMyJob(token, id!));
  const [updated, setUpdated] = useState<MyJobDetail | null>(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const job = updated ?? loaded.data;

  const act = async (run: (token: string | null) => Promise<MyJobDetail>, action: string) => {
    if (busy) return;
    setBusy(true);
    setBanner(null);
    try {
      setUpdated(await run(await getToken()));
      setConfirmCancel(false);
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 409) {
        setBanner('تغيّرت حالة الطلب. حدّث الصفحة وحاول مرة أخرى.');
        loaded.reload();
        setUpdated(null);
      } else setBanner(describeSaveError(err, action));
    } finally {
      setBusy(false);
    }
  };

  if (!job) {
    return (
      <ClientScreen title="تفاصيل الطلب" onBack={back}>
        {loaded.error ? <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: loaded.reload }} /> : <LoadingRow />}
      </ClientScreen>
    );
  }

  const active = job.status === 'open' || job.status === 'in_progress';
  const pending = job.offers.filter((o) => o.status === 'pending').length;

  return (
    <ClientScreen title="تفاصيل الطلب" onBack={back}>
      <ScrollView contentContainerClassName="px-5 pb-10" showsVerticalScrollIndicator={false}>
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
          <Text
            className={`rounded-full px-2.5 py-0.5 font-tajawal-bold text-[12px] ${active ? 'bg-ob-tealSoft text-ob-teal' : 'bg-ob-sand text-ob-muted'}`}>
            {JOB_STATUS_LABELS[job.status]}
          </Text>
        </View>
        <Text className="mt-3 text-right font-tajawal text-[15.5px] leading-[26px] text-ob-text">{job.description}</Text>
        {active && job.offersClosed ? (
          <Text className="mt-2 text-right font-tajawal-medium text-[13px] text-ob-muted">أغلقت الطلب أمام العروض الجديدة.</Text>
        ) : null}

        <SectionLabel>{job.offers.length ? `العروض (${job.offers.length})` : 'العروض'}</SectionLabel>
        <ErrorBanner message={banner} />
        {job.offers.length ? (
          <View className="gap-3">
            {job.offers.map((offer) => (
              <OfferCard
                key={offer.id}
                offer={offer}
                jobId={job.id}
                canAccept={active}
                busy={busy}
                onAccept={(closeOthers) => act((token) => acceptOffer(token, job.id, offer.id, closeOthers), 'accept_offer')}
                onDone={() => act((token) => markDoneAsClient(token, offer.id), 'mark_done')}
                onReview={(rating, comment) => act((token) => sendReview(token, offer.id, rating, comment), 'review')}
              />
            ))}
          </View>
        ) : (
          <Text className="text-right font-tajawal text-[14px] leading-[22px] text-ob-muted">
            {active ? 'لم تصلك عروض بعد. سيظهر هنا كل عرض يرسله حرفي في بلديتك.' : 'لا توجد عروض على هذا الطلب.'}
          </Text>
        )}

        {active ? (
          <View className="mt-8 gap-2">
            {confirmCancel ? (
              <>
                <Text className="text-right font-tajawal-medium text-[13.5px] text-ob-muted">
                  {pending ? `سيتم رفض ${pending} عروض بانتظار ردك. هل تريد إلغاء الطلب؟` : 'هل تريد إلغاء الطلب؟'}
                </Text>
                <Button label="نعم، ألغِ الطلب" tone="danger" disabled={busy} onPress={() => act((token) => cancelJob(token, job.id), 'cancel_job')} />
                <Pressable onPress={() => setConfirmCancel(false)} disabled={busy} accessibilityRole="button" className="self-center py-1">
                  <Text className="font-tajawal-bold text-[13.5px] text-ob-muted">رجوع</Text>
                </Pressable>
              </>
            ) : (
              <Button label="إلغاء الطلب" tone="danger" disabled={busy} onPress={() => setConfirmCancel(true)} />
            )}
          </View>
        ) : null}
      </ScrollView>
    </ClientScreen>
  );
}
