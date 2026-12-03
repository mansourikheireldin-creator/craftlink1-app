import { useAuth } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { FlashList } from '@shopify/flash-list';
import { router, useLocalSearchParams } from 'expo-router';
import { type ComponentRef, type ReactNode, useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { ClientScreen } from '@/components/directory/client-screen';
import { CraftsmanCard } from '@/components/directory/craftsman-card';
import { EmptyState, FilterChip, LOAD_ERROR, LoadingRow, SearchInput } from '@/components/directory/ui';
import { craftIcon } from '@/components/onboarding/craftsman-controls';
import { Icon } from '@/components/onboarding/icon';
import { colors } from '@/constants/colors';
import { type CraftsmanCard as Card, type DirectoryFilters, directoryQuery, fetchCraftsmen, useLoad } from '@/lib/directory';
import { fetchCatalog } from '@/lib/onboarding/onboarding-api';

const PAGE = 20;
const DEBOUNCE_MS = 350;

/** Results always say which search they belong to, so "loading" is just "not for this search yet". */
type Results = { forKey: string | null; items: Card[]; nextOffset: number | null; error: unknown };

/**
 * A horizontal chip row laid out right-to-left: the first chip sits on the right and the row
 * starts scrolled to the right edge, so it reads naturally in Arabic.
 */
function ChipRow({ children }: { children: ReactNode }) {
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView
      ref={ref}
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="flex-row-reverse gap-2 px-5"
      onContentSizeChange={() => ref.current?.scrollToEnd({ animated: false })}>
      {children}
    </ScrollView>
  );
}

/** Design: "البحث" — search, craft and area filters, and the results. */
export default function SearchScreen() {
  const params = useLocalSearchParams<{ craft?: string; q?: string }>();
  const { getToken } = useAuth();
  const catalog = useLoad('catalog', (token) => fetchCatalog(token));

  const [text, setText] = useState(params.q ?? '');
  const [q, setQ] = useState(params.q ?? '');
  const [craft, setCraft] = useState<string | null>(params.craft ?? null);
  const [commune, setCommune] = useState<string | null>(null);
  const [availableNow, setAvailableNow] = useState(false);
  const [results, setResults] = useState<Results>({ forKey: null, items: [], nextOffset: null, error: null });
  const [loadingMore, setLoadingMore] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Search as the user types, without a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => setQ(text), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text]);

  const filters: DirectoryFilters = { craft, commune, availableNow, q };
  // A retry is a new search too, so it shows the spinner again.
  const key = `${directoryQuery(filters)}#${attempt}`;
  const current = results.forKey === key;
  const loading = !current;
  const items = current ? results.items : [];

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const page = await fetchCraftsmen(await getToken(), filters, 0, PAGE);
        if (active) setResults({ forKey: key, items: page.items, nextOffset: page.nextOffset, error: null });
      } catch (error) {
        if (!active) return;
        Sentry.captureException(error, { tags: { area: 'directory', action: 'search' } });
        setResults({ forKey: key, items: [], nextOffset: null, error });
      }
    })();
    // A newer search (or leaving the screen) makes this response stale.
    return () => {
      active = false;
    };
    // `filters` is fully described by `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, getToken]);

  const loadMore = async () => {
    if (!current || loadingMore || results.nextOffset === null) return;
    const forKey = key;
    setLoadingMore(true);
    try {
      const page = await fetchCraftsmen(await getToken(), filters, results.nextOffset, PAGE);
      setResults((r) =>
        r.forKey === forKey ? { ...r, items: [...r.items, ...page.items], nextOffset: page.nextOffset } : r,
      );
    } catch (error) {
      // Keep what's shown; scrolling again retries.
      Sentry.captureException(error, { tags: { area: 'directory', action: 'load_more' } });
    } finally {
      setLoadingMore(false);
    }
  };

  const crafts = (catalog.data?.crafts ?? []).filter((c) => c.slug !== 'other');
  const communes = catalog.data?.communes ?? [];
  const hasFilters = !!(craft || commune || availableNow || q.trim());

  const clearFilters = () => {
    setText('');
    setQ('');
    setCraft(null);
    setCommune(null);
    setAvailableNow(false);
  };

  const header = (
    <View className="gap-3 pb-4">
      <View className="px-5">
        <SearchInput value={text} onChangeText={setText} autoFocus={!params.craft} />
      </View>
      <ChipRow>
        <FilterChip label="كل الحرف" selected={!craft} onPress={() => setCraft(null)} />
        {crafts.map((c) => (
          <FilterChip
            key={c.slug}
            label={c.nameAr}
            selected={craft === c.slug}
            onPress={() => setCraft(craft === c.slug ? null : c.slug)}
            icon={<Icon {...craftIcon(c.slug, c.icon)} size={16} color={craft === c.slug ? '#FFFFFF' : colors.ob.teal} />}
          />
        ))}
      </ChipRow>
      <ChipRow>
        <FilterChip
          label="متاح الآن"
          selected={availableNow}
          onPress={() => setAvailableNow(!availableNow)}
          icon={<View className={`h-[8px] w-[8px] rounded-full ${availableNow ? 'bg-white' : 'bg-ob-success'}`} />}
        />
        <FilterChip label="كل البلديات" selected={!commune} onPress={() => setCommune(null)} />
        {communes.map((c) => (
          <FilterChip
            key={c.slug}
            label={c.nameAr}
            selected={commune === c.slug}
            onPress={() => setCommune(commune === c.slug ? null : c.slug)}
          />
        ))}
      </ChipRow>
      {items.length ? (
        <Text className="px-5 text-right font-tajawal-bold text-[15px] text-ob-text">النتائج</Text>
      ) : null}
    </View>
  );

  const empty = loading ? (
    <LoadingRow />
  ) : results.error ? (
    <EmptyState {...LOAD_ERROR} action={{ label: 'إعادة المحاولة', onPress: () => setAttempt((n) => n + 1) }} />
  ) : (
    <EmptyState
      icon={{ ios: 'magnifyingglass', material: 'search_off' }}
      title="لا توجد نتائج"
      message={hasFilters ? 'جرّب كلمة أخرى أو أزل بعض الفلاتر.' : 'لا يوجد حرفيون مسجّلون بعد.'}
      action={hasFilters ? { label: 'إزالة الفلاتر', onPress: clearFilters } : undefined}
    />
  );

  return (
    <ClientScreen title="البحث" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
      <FlashList
        data={items}
        keyExtractor={(c) => c.id}
        renderItem={({ item }) => (
          <View className="px-5 pb-3">
            <CraftsmanCard craftsman={item} />
          </View>
        )}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={loadingMore ? <LoadingRow /> : null}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 32 }}
      />
    </ClientScreen>
  );
}
