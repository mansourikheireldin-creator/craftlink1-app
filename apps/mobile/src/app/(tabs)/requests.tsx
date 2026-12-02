import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';
import { useLoad } from '@/lib/directory';
import { imageUrl } from '@/lib/image-url';
import { fetchMyJobs, JOB_STATUS_LABELS, type MyJob } from '@/lib/jobs';

const THUMB = 64;

function JobRow({ job }: { job: MyJob }) {
  const thumb = imageUrl(job.photoPath, THUMB, THUMB);
  const date = new Date(job.createdAt).toLocaleDateString('ar-DZ', { day: 'numeric', month: 'long' });
  const active = job.status === 'open' || job.status === 'in_progress';
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/jobs/[id]', params: { id: job.id } })}
      className="flex-row-reverse gap-3 rounded-[16px] border bg-ob-card p-3 active:opacity-85"
      style={{ borderColor: colors.ob.border }}
      accessibilityRole="button"
      accessibilityLabel={`${job.craft.nameAr}، ${job.commune.nameAr}، ${JOB_STATUS_LABELS[job.status]}، ${job.offersCount} عروض`}>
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
          <Text
            className={`rounded-full px-2.5 py-0.5 font-tajawal-bold text-[12px] ${active ? 'bg-ob-tealSoft text-ob-teal' : 'bg-ob-sand text-ob-muted'}`}>
            {JOB_STATUS_LABELS[job.status]}
          </Text>
        </View>
        <Text className="text-right font-tajawal text-[13.5px] leading-[21px] text-ob-muted" numberOfLines={2}>
          {job.description}
        </Text>
        <View className="flex-row-reverse items-center gap-3">
          <Text className="font-tajawal-medium text-[12.5px] text-ob-muted">{date}</Text>
          {job.urgency === 'urgent' ? (
            <Text className="font-tajawal-bold text-[12.5px] text-ob-terracotta">مستعجل</Text>
          ) : null}
          <Text className="font-tajawal-bold text-[12.5px] text-ob-teal">
            {job.offersCount ? `${job.offersCount} عروض` : 'بانتظار العروض'}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

function NewRequestButton() {
  return (
    <Pressable
      onPress={() => router.push('/jobs/new')}
      accessibilityRole="button"
      className="h-[50px] flex-row-reverse items-center justify-center gap-2 rounded-[14px] bg-ob-terracotta active:opacity-85">
      <Icon ios="plus" material="add" size={20} color="#FFFFFF" />
      <Text className="font-tajawal-bold text-[16px] text-white">طلب خدمة جديد</Text>
    </Pressable>
  );
}

/** "طلباتي" — the client's requests (Phase 6). Offers on each request come next. */
export default function RequestsScreen() {
  // Reload whenever the tab is shown, so a request posted a moment ago appears.
  const [visit, setVisit] = useState(0);
  useFocusEffect(useCallback(() => setVisit((n) => n + 1), []));
  const jobs = useLoad(`my-jobs-${visit}`, fetchMyJobs);

  return (
    <ClientScreen title="طلباتي">
      <ScrollView contentContainerClassName="grow gap-3 px-5 pb-8 pt-3">
        {jobs.data && jobs.data.length > 0 ? (
          <>
            <NewRequestButton />
            {jobs.data.map((job) => (
              <JobRow key={job.id} job={job} />
            ))}
          </>
        ) : jobs.loading && !jobs.data ? (
          <LoadingRow />
        ) : jobs.error && !jobs.data ? (
          <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: jobs.reload }} />
        ) : (
          <View className="grow justify-center">
            <EmptyState
              icon={{ ios: 'doc.text', material: 'assignment' }}
              title="لا توجد طلبات بعد"
              message="انشر طلب خدمة، وسيصلك عرض من الحرفيين المناسبين في بلديتك."
              action={{ label: 'طلب خدمة جديد', onPress: () => router.push('/jobs/new') }}
            />
          </View>
        )}
      </ScrollView>
    </ClientScreen>
  );
}
