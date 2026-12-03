import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';

import { BannerStrip } from '@/components/directory/banner-strip';
import { ClientScreen } from '@/components/directory/client-screen';
import { CraftsmanCard } from '@/components/directory/craftsman-card';
import { EmptyState, LOAD_ERROR, LoadingRow, SearchButton, SectionHeader } from '@/components/directory/ui';
import { NotificationPrompt } from '@/components/notification-prompt';
import { craftIcon } from '@/components/onboarding/craftsman-controls';
import { Icon } from '@/components/onboarding/icon';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { colors } from '@/constants/colors';
import { fetchBanners } from '@/lib/banners';
import { fetchCraftsmen, useLoad } from '@/lib/directory';
import { fetchCatalog } from '@/lib/onboarding/onboarding-api';

const FEATURED_COUNT = 5;
const GRID_CRAFTS = 8;
const COLUMNS = 4;
const tileShadow = '0px 2px 8px rgba(120, 84, 40, 0.06)';

const openSearch = (params?: { craft: string }) => router.push({ pathname: '/search', params });

function CraftShortcut({ slug, icon, label }: { slug: string; icon?: string | null; label: string }) {
  return (
    <Pressable
      onPress={() => openSearch({ craft: slug })}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-1 items-center gap-1.5 rounded-[14px] border bg-ob-card px-1 py-3 active:opacity-80"
      style={{ borderColor: colors.ob.border, boxShadow: tileShadow }}>
      <Icon {...craftIcon(slug, icon)} size={26} />
      <Text numberOfLines={1} className="text-center font-tajawal-bold text-[12.5px] text-ob-text">
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * Client home (design: "الصفحة الرئيسية (العميل)"): search, the most requested crafts, and
 * craftsmen in Boumerdès — available now first, then newest (top-rated once reviews exist).
 */
export default function HomeScreen() {
  const { state } = useOnboarding();
  const firstName = state?.profile?.firstName;
  const catalog = useLoad('catalog', (token) => fetchCatalog(token));
  const featured = useLoad('featured', (token) => fetchCraftsmen(token, {}, 0, FEATURED_COUNT));
  const promo = useLoad('banners', (token) => fetchBanners(token));
  const [refreshing, setRefreshing] = useState(false);

  const refresh = () => {
    setRefreshing(true);
    catalog.reload();
    featured.reload();
    promo.reload();
    // The loads report their own state; the spinner only needs to acknowledge the pull.
    setTimeout(() => setRefreshing(false), 600);
  };

  const crafts = (catalog.data?.crafts ?? []).filter((c) => c.slug !== 'other').slice(0, GRID_CRAFTS);
  const rows: (typeof crafts)[] = [];
  for (let i = 0; i < crafts.length; i += COLUMNS) rows.push(crafts.slice(i, i + COLUMNS));

  return (
    <ClientScreen>
      <ScrollView
        className="flex-1"
        contentContainerClassName="px-5 pb-8"
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ob.teal} />}>
        {/* Top bar: logo on the right, notifications on the left (RTL). */}
        <View className="h-[60px] flex-row-reverse items-center justify-between">
          <Image
            source={require('@/assets/images/craft-logo.png')}
            accessibilityLabel="Craft"
            contentFit="contain"
            style={{ width: 38, height: 46 }}
          />
          <Pressable
            onPress={() => router.push('/notifications')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="الإشعارات"
            className="h-[44px] w-[44px] items-center justify-center rounded-full bg-ob-card active:opacity-80">
            <Icon ios="bell" material="notifications" size={22} color={colors.ob.text} />
          </Pressable>
        </View>

        {/* Hero */}
        <View className="mt-2 overflow-hidden rounded-[20px] bg-ob-teal px-5 pb-10 pt-6">
          <View className="absolute -left-4 -top-2 opacity-15">
            <Icon ios="hammer" material="construction" size={120} color="#FFFFFF" />
          </View>
          {firstName ? (
            <Text className="text-right font-tajawal-medium text-[14px] text-white/80">مرحباً {firstName} 👋</Text>
          ) : null}
          <Text className="mt-1 text-right font-tajawal-extrabold text-[22px] leading-[32px] text-white">
            ابحث عن حرفي محترف{'\n'}في بومرداس
          </Text>
          <Text className="mt-1 text-right font-tajawal text-[14px] text-white/85">بسهولة، بسرعة وبثقة</Text>
        </View>

        <View className="-mt-6 px-3">
          <SearchButton onPress={() => openSearch()} />
        </View>

        <NotificationPrompt role="client" />

        {/* Banners (admin panel). A failed load just hides the strip. */}
        {promo.data?.length ? (
          <View className="mt-6">
            <BannerStrip banners={promo.data} />
          </View>
        ) : null}

        {/* Crafts */}
        <View className="mt-7">
          <SectionHeader title="الخدمات الأكثر طلباً" action={{ label: 'الكل', onPress: () => openSearch() }} />
          {catalog.loading && !catalog.data ? (
            <LoadingRow />
          ) : catalog.error && !catalog.data ? (
            <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: catalog.reload }} />
          ) : (
            <View className="gap-3">
              {rows.map((row) => (
                <View key={row[0].slug} className="flex-row-reverse gap-3">
                  {row.map((c) => (
                    <CraftShortcut key={c.slug} slug={c.slug} icon={c.icon} label={c.nameAr} />
                  ))}
                  {/* Keep tiles the same width on a short last row. */}
                  {Array.from({ length: COLUMNS - row.length }, (_, i) => (
                    <View key={`pad-${i}`} className="flex-1" />
                  ))}
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Craftsmen */}
        <View className="mt-8">
          <SectionHeader title="حرفيون في بومرداس" action={{ label: 'الكل', onPress: () => openSearch() }} />
          {featured.loading && !featured.data ? (
            <LoadingRow />
          ) : featured.error && !featured.data ? (
            <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: featured.reload }} />
          ) : featured.data?.items.length ? (
            <View className="gap-3">
              {featured.data.items.map((c) => (
                <CraftsmanCard key={c.id} craftsman={c} />
              ))}
            </View>
          ) : (
            <EmptyState
              icon={{ ios: 'person.2', material: 'groups' }}
              title="لا يوجد حرفيون بعد"
              message="نعمل على تسجيل أول الحرفيين في بومرداس. عُد قريباً!"
            />
          )}
        </View>
      </ScrollView>
    </ClientScreen>
  );
}
