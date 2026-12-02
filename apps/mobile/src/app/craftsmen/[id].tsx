import { useAuth } from '@clerk/expo';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStartChat } from '@/components/chat/use-start-chat';
import { Avatar } from '@/components/directory/avatar';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { CLIENT_MAX_WIDTH } from '@/components/directory/client-screen';
import { AvailableBadge, experienceLabel, VerifiedBadge } from '@/components/directory/craftsman-card';
import { RatingBadge, Stars } from '@/components/directory/stars';
import { EmptyState, LOAD_ERROR, LoadingRow } from '@/components/directory/ui';
import { craftIcon } from '@/components/onboarding/craftsman-controls';
import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import { craftLabel, fetchCraftsman, useLoad } from '@/lib/directory';
import { imageUrl } from '@/lib/image-url';
import { describeSaveError } from '@/lib/onboarding/errors';
import { blockUser } from '@/lib/safety';

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const QUALIFICATION = { certificate: 'حاصل على شهادة مهنية', experience_only: 'خبرة عملية' } as const;
const HERO_HEIGHT = 280;
const PORTFOLIO_COLUMNS = 3;
const PORTFOLIO_GAP = 8;

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3 border-t pt-5" style={{ borderColor: colors.ob.border }}>
      <Text accessibilityRole="header" className="text-right font-tajawal-bold text-[17px] text-ob-text">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Tag({ label, icon }: { label: string; icon?: ReactNode }) {
  return (
    <View className="flex-row-reverse items-center gap-1.5 rounded-full bg-ob-tealSoft px-3 py-1.5">
      {icon}
      <Text className="font-tajawal-bold text-[13px] text-ob-teal">{label}</Text>
    </View>
  );
}

function RoundButton({ onPress, label, children }: { onPress: () => void; label: string; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-[42px] w-[42px] items-center justify-center rounded-full bg-white/90 active:opacity-80">
      {children}
    </Pressable>
  );
}

/** Design: "تفاصيل الحرفي" — a craftsman's public profile. */
export default function CraftsmanProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { state } = useOnboarding();
  const chat = useStartChat();
  const { getToken } = useAuth();
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);
  const block = async () => {
    try {
      await blockUser(await getToken(), { craftsmanId: id! });
      goBack();
    } catch (err) {
      setBlockError(describeSaveError(err, 'block'));
    }
  };
  const { width } = useWindowDimensions();
  const contentWidth = Math.min(width, CLIENT_MAX_WIDTH);
  const { data: c, error, loading, reload } = useLoad(id ? `craftsman:${id}` : null, (token) => fetchCraftsman(token, id!));

  const notFound = error instanceof ApiRequestError && error.status === 404;

  if (!c) {
    return (
      <View className="flex-1 bg-ob-sand" style={{ paddingTop: insets.top }}>
        <StatusBar style="dark" />
        <View className="h-[56px] flex-row-reverse items-center px-3">
          <RoundButton onPress={goBack} label="رجوع">
            <Icon ios="chevron.right" material="arrow_forward_ios" size={20} color={colors.ob.text} />
          </RoundButton>
        </View>
        {loading ? (
          <LoadingRow />
        ) : notFound ? (
          <EmptyState
            icon={{ ios: 'person.crop.circle.badge.questionmark', material: 'person_off' }}
            title="الحرفي غير موجود"
            message="ربما لم يعد هذا الملف متاحاً."
            action={{ label: 'رجوع', onPress: goBack }}
          />
        ) : (
          <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: reload }} />
        )}
      </View>
    );
  }

  const primary = c.crafts.find((k) => k.isPrimary) ?? c.crafts[0];
  const craft = primary ? craftLabel(primary, primary.customName) : '';
  const specialties = c.crafts.filter((k) => k !== primary);
  const heroUri = imageUrl(c.photoPath, contentWidth, HERO_HEIGHT);
  const tile = (contentWidth - 40 - PORTFOLIO_GAP * (PORTFOLIO_COLUMNS - 1)) / PORTFOLIO_COLUMNS;

  return (
    <View className="flex-1 items-center bg-ob-sand">
      <StatusBar style={heroUri ? 'light' : 'dark'} />
      <View className="w-full flex-1" style={{ maxWidth: CLIENT_MAX_WIDTH }}>
        <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 24 }} showsVerticalScrollIndicator={false}>
          {/* Hero: the photo, or a teal block with the initials when there's none. */}
          <View style={{ height: HERO_HEIGHT + insets.top }} className="bg-ob-teal">
            {heroUri ? (
              <Image
                source={{ uri: heroUri }}
                style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
                contentFit="cover"
                transition={200}
                accessibilityLabel={`صورة ${c.firstName} ${c.lastName}`}
              />
            ) : (
              <View className="flex-1 items-center justify-center" style={{ paddingTop: insets.top }}>
                <Avatar path={null} firstName={c.firstName} lastName={c.lastName} size={120} />
              </View>
            )}
            <View className="absolute left-0 right-0 flex-row-reverse justify-between px-4" style={{ top: insets.top + 8 }}>
              <RoundButton onPress={goBack} label="رجوع">
                <Icon ios="chevron.right" material="arrow_forward_ios" size={20} color={colors.ob.text} />
              </RoundButton>
            </View>
            {c.availableNow ? (
              <View className="absolute bottom-10 right-5">
                <AvailableBadge />
              </View>
            ) : null}
          </View>

          {/* Body overlaps the hero, as in the design. */}
          <View className="-mt-6 gap-5 rounded-t-[24px] bg-ob-sand px-5 pt-6">
            <View className="gap-1.5">
              <Text accessibilityRole="header" className="text-right font-tajawal-extrabold text-[24px] text-ob-text">
                {c.firstName} {c.lastName}
              </Text>
              <View className="flex-row-reverse items-center gap-2">
                {primary ? <Icon {...craftIcon(primary.slug)} size={18} /> : null}
                <Text className="font-tajawal-bold text-[16px] text-ob-teal">{craft}</Text>
              </View>
              <View className="mt-1 flex-row-reverse flex-wrap items-center gap-x-4 gap-y-1">
                <View className="flex-row-reverse items-center gap-1">
                  <Icon ios="mappin.and.ellipse" material="location_on" size={16} color={colors.ob.muted} />
                  <Text className="font-tajawal-medium text-[14px] text-ob-muted">{c.mainCommune.nameAr}</Text>
                </View>
                <View className="flex-row-reverse items-center gap-1">
                  <Icon ios="clock" material="schedule" size={16} color={colors.ob.muted} />
                  <Text className="font-tajawal-medium text-[14px] text-ob-muted">{experienceLabel(c.experienceYears)}</Text>
                </View>
                <View className="flex-row-reverse items-center gap-1">
                  <Icon ios="rosette" material="workspace_premium" size={16} color={colors.ob.muted} />
                  <Text className="font-tajawal-medium text-[14px] text-ob-muted">{QUALIFICATION[c.qualification]}</Text>
                </View>
                <RatingBadge rating={c.rating} />
                {c.verified ? <VerifiedBadge size={16} /> : null}
              </View>
            </View>

            {c.bio ? (
              <Section title="نبذة عني">
                <Text className="text-right font-tajawal text-[15px] leading-[25px] text-ob-text">{c.bio}</Text>
              </Section>
            ) : null}

            {specialties.length ? (
              <Section title="التخصصات">
                <View className="flex-row-reverse flex-wrap gap-2">
                  {specialties.map((k) => (
                    <Tag key={k.slug} label={craftLabel(k, k.customName)} icon={<Icon {...craftIcon(k.slug)} size={14} />} />
                  ))}
                </View>
              </Section>
            ) : null}

            <Section title="مناطق العمل">
              <View className="flex-row-reverse flex-wrap gap-2">
                {c.servedCommunes.map((m) => (
                  <Tag key={m.slug} label={m.nameAr} />
                ))}
              </View>
            </Section>

            <Section title="أوقات العمل">
              <View className="overflow-hidden rounded-[14px] border bg-ob-card" style={{ borderColor: colors.ob.border }}>
                {c.workingHours.map((h, i) => (
                  <View
                    key={h.weekday}
                    className={`min-h-[46px] flex-row-reverse items-center justify-between px-4 ${i ? 'border-t' : ''}`}
                    style={{ borderColor: colors.ob.border }}>
                    <Text className="font-tajawal-medium text-[14.5px] text-ob-text">{WEEKDAYS[h.weekday]}</Text>
                    {/* In Arabic text the bidi algorithm would flip "09:00 – 13:00"; the LTR isolate
                        (U+2066 … U+2069) keeps the range in reading order on every platform. */}
                    <Text className="font-tajawal-bold text-[14.5px] text-ob-teal">{`⁦${h.start} – ${h.end}⁩`}</Text>
                  </View>
                ))}
              </View>
            </Section>

            {c.portfolio.length ? (
              <Section title="أعمال سابقة">
                <View className="flex-row-reverse flex-wrap" style={{ gap: PORTFOLIO_GAP }}>
                  {c.portfolio.map((p) => {
                    const uri = imageUrl(p.filePath, tile, tile);
                    return uri ? (
                      <Image
                        key={p.fileId}
                        source={{ uri }}
                        style={{ width: tile, height: tile, borderRadius: 12 }}
                        contentFit="cover"
                        transition={150}
                        accessibilityLabel="صورة من أعمال الحرفي"
                      />
                    ) : null;
                  })}
                </View>
              </Section>
            ) : null}

            <Section title={c.rating?.count ? `التقييمات (${c.rating.count})` : 'التقييمات'}>
              {c.reviews?.length ? (
                <View className="gap-3">
                  {c.reviews.map((r) => (
                    <View key={r.createdAt} className="gap-1 rounded-[14px] border bg-ob-card px-4 py-3" style={{ borderColor: colors.ob.border }}>
                      <View className="flex-row-reverse items-center justify-between">
                        <Text className="font-tajawal-bold text-[14px] text-ob-text">{r.reviewerFirstName ?? 'عميل'}</Text>
                        <Stars value={r.rating} size={14} />
                      </View>
                      {r.comment ? <Text className="text-right font-tajawal text-[14px] leading-[22px] text-ob-text">{r.comment}</Text> : null}
                      <Text className="text-right font-tajawal text-[12px] text-ob-muted">
                        {new Date(r.createdAt).toLocaleDateString('ar-DZ', { day: 'numeric', month: 'long', year: 'numeric' })}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : (
                <Text className="text-right font-tajawal text-[14px] text-ob-muted">لا توجد تقييمات بعد.</Text>
              )}
            </Section>

            {/* Phase 10: report or block (clients viewing someone else's profile). */}
            {state?.role === 'client' && state.craftsman?.id !== id ? (
              <View className="items-center gap-2 border-t pt-5" style={{ borderColor: colors.ob.border }}>
                {confirmBlock ? (
                  <>
                    <Text className="text-center font-tajawal-medium text-[13.5px] text-ob-text">
                      حظر هذا الحرفي؟ لن يظهر لك ولن يتمكن أحدكما من مراسلة الآخر.
                    </Text>
                    <View className="flex-row-reverse gap-6">
                      <Pressable onPress={block} accessibilityRole="button" hitSlop={8}>
                        <Text className="font-tajawal-bold text-[14px] text-ob-danger">نعم، احظره</Text>
                      </Pressable>
                      <Pressable onPress={() => setConfirmBlock(false)} accessibilityRole="button" hitSlop={8}>
                        <Text className="font-tajawal-bold text-[14px] text-ob-muted">إلغاء</Text>
                      </Pressable>
                    </View>
                  </>
                ) : (
                  <View className="flex-row-reverse gap-6">
                    <Pressable
                      onPress={() => router.push({ pathname: '/report', params: { type: 'craftsman', id: id! } })}
                      accessibilityRole="button"
                      hitSlop={8}>
                      <Text className="font-tajawal-bold text-[13.5px] text-ob-muted">إبلاغ عن الملف</Text>
                    </Pressable>
                    <Pressable onPress={() => setConfirmBlock(true)} accessibilityRole="button" hitSlop={8}>
                      <Text className="font-tajawal-bold text-[13.5px] text-ob-danger">حظر</Text>
                    </Pressable>
                  </View>
                )}
                {blockError ? <Text className="text-center font-tajawal text-[12.5px] text-ob-danger">{blockError}</Text> : null}
              </View>
            ) : null}
          </View>
        </ScrollView>

        {/* Contact actions: clients only, and never on the viewer's own craftsman profile. */}
        {state?.role === 'client' && state.craftsman?.id !== id ? (
          <View
            className="gap-2 border-t bg-ob-card px-5 pt-3"
            style={{ borderColor: colors.ob.border, paddingBottom: Math.max(insets.bottom, 12) }}>
            <View className="flex-row-reverse gap-3">
              <Pressable
                onPress={() => chat.start(id!)}
                disabled={chat.busy}
                accessibilityRole="button"
                className={`h-[50px] flex-1 items-center justify-center rounded-[14px] bg-ob-teal active:opacity-85 ${chat.busy ? 'opacity-60' : ''}`}>
                <Text className="font-tajawal-bold text-[16px] text-white">{chat.busy ? 'جارٍ الفتح…' : 'محادثة'}</Text>
              </Pressable>
              <Pressable
                onPress={() => router.push('/jobs/new')}
                accessibilityRole="button"
                className="h-[50px] flex-1 items-center justify-center rounded-[14px] active:opacity-85"
                style={{ backgroundColor: colors.brand.orange }}>
                <Text className="font-tajawal-bold text-[16px] text-white">طلب الخدمة</Text>
              </Pressable>
            </View>
            {chat.error ? (
              <Text className="text-center font-tajawal-medium text-[12.5px] text-ob-danger">{chat.error}</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
