import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';
import { fetchCraftsmanJobs, formatDzd, OFFER_STATUS_LABELS, type CraftsmanJob } from '@/lib/craftsman-jobs';
import { useLoad } from '@/lib/directory';
import { imageUrl } from '@/lib/image-url';

const THUMB = 64;

function JobRow({ job }: { job: CraftsmanJob }) {
  const thumb = imageUrl(job.photoPath, THUMB, THUMB);
  const date = new Date(job.createdAt).toLocaleDateString('ar-DZ', { day: 'numeric', month: 'long' });
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/craftsman/jobs/[id]', params: { id: job.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${job.craft.nameAr}، ${job.commune.nameAr}${job.urgency === 'urgent' ? '، مستعجل' : ''}`}
      className="flex-row-reverse gap-3 rounded-[16px] border bg-ob-card p-3 active:opacity-85"
      style={{ borderColor: job.urgency === 'urgent' ? colors.ob.terracotta : colors.ob.border }}>
      {thumb ? (
        <Image source={{ uri: thumb }} style={{ width: THUMB, height: THUMB, borderRadius: 12 }} contentFit="cover" />
      ) : (
        <View className="items-center justify-center rounded-[12px] bg-ob-tealSoft" style={{ width: THUMB, height: THUMB }}>
          <Icon ios="wrench.and.screwdriver" material="handyman" size={26} />
        </View>
      )}
      <View className="flex-1 gap-1">
        <View className="flex-row-reverse items-center justify-between gap-2">
          <Text className="flex-1 text-right font-tajawal-bold text-[15.5px] text-ob-text" numberOfLines={1}>
            {job.craft.nameAr} · {job.commune.nameAr}
          </Text>
          {job.urgency === 'urgent' ? (
            <Text className="rounded-full bg-ob-terracotta px-2.5 py-0.5 font-tajawal-bold text-[12px] text-white">مستعجل</Text>
          ) : null}
        </View>
        <Text className="text-right font-tajawal text-[13.5px] leading-[21px] text-ob-muted" numberOfLines={2}>
          {job.description}
        </Text>
        <View className="flex-row-reverse items-center gap-3">
          <Text className="font-tajawal-medium text-[12.5px] text-ob-muted">{date}</Text>
          {job.myOffer ? (
            <Text className="font-tajawal-bold text-[12.5px] text-ob-teal">
              {OFFER_STATUS_LABELS[job.myOffer.status]} · {formatDzd(job.myOffer.priceDzd)}
            </Text>
          ) : (
            <Text className="font-tajawal-bold text-[12.5px] text-ob-terracotta">أرسل عرضك</Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

/** "الطلبات" — client requests in the craftsman's crafts and communes, and jobs they offered on (Phase 6). */
export default function CraftsmanRequestsScreen() {
  // Reload whenever the tab is shown, so new requests and offer changes appear.
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => setVisit((n) => n + 1), []));
  const jobs = useLoad(`craftsman-jobs-${visit}`, fetchCraftsmanJobs);

  return (
    <ClientScreen title="الطلبات">
      <ScrollView contentContainerClassName="grow gap-3 px-5 pb-8 pt-3">
        {jobs.data && jobs.data.length > 0 ? (
          jobs.data.map((job) => <JobRow key={job.id} job={job} />)
        ) : jobs.loading && !jobs.data ? (
          <LoadingRow />
        ) : jobs.error && !jobs.data ? (
          <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: jobs.reload }} />
        ) : (
          <View className="grow justify-center">
            <EmptyState
              icon={{ ios: 'briefcase', material: 'work' }}
              title="لا توجد طلبات حالياً"
              message="ستظهر هنا طلبات العملاء في حرفتك وفي البلديات التي تخدمها. أضف تخصصات أو بلديات لتصلك طلبات أكثر."
              action={{ label: 'البلديات وأوقات العمل', onPress: () => router.push('/craftsman/edit-area') }}
            />
          </View>
        )}
      </ScrollView>
    </ClientScreen>
  );
}
