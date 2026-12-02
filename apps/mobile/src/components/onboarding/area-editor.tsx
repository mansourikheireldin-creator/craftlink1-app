import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { CommuneField, communeMatches, SearchField } from '@/components/onboarding/commune-field';
import { CheckListRow, SectionLabel } from '@/components/onboarding/craftsman-controls';
import { colors } from '@/constants/colors';
import { normalizeSearch, type CraftsmanDraft } from '@/lib/onboarding/craftsman-form';
import type { CatalogCommune } from '@/lib/onboarding/onboarding-api';

type Area = CraftsmanDraft['area'];

/**
 * Main commune (picked from a sheet) and the communes served. The main commune always counts as
 * served. Used by onboarding step 4 and by the craftsman's "communes and hours" editor.
 */
export function AreaEditor({
  value: a,
  onChange,
  communes,
  mainError,
}: {
  value: Area;
  onChange: (patch: Partial<Area>) => void;
  communes: CatalogCommune[];
  /** Shown under the main commune field. */
  mainError?: string;
}) {
  const [query, setQuery] = useState('');
  const [mainAdded, setMainAdded] = useState(false);

  const main = communes.find((c) => c.slug === a.mainCommune) ?? null;
  const served = new Set(a.served);
  if (a.mainCommune) served.add(a.mainCommune);

  const visible = communes.filter((c) => communeMatches(c, normalizeSearch(query)));
  const visibleSelectable = visible.filter((c) => c.slug !== a.mainCommune);
  const allVisibleSelected = visibleSelectable.length > 0 && visibleSelectable.every((c) => served.has(c.slug));
  const anyRemovable = [...served].some((s) => s !== a.mainCommune);

  const chooseMain = (slug: string) => {
    const added = !a.served.includes(slug);
    onChange({ mainCommune: slug, served: added ? [slug, ...a.served] : a.served });
    setMainAdded(added);
  };
  const toggle = (slug: string) =>
    onChange({ served: served.has(slug) ? a.served.filter((s) => s !== slug) : [...a.served, slug] });
  const selectAllVisible = () => {
    const next = new Set(a.served);
    visible.forEach((c) => next.add(c.slug));
    onChange({ served: [...next] });
  };
  const clearVisible = () => {
    // Clears what the search shows (everything when there is no search), keeping the main commune.
    const hide = new Set(visible.map((c) => c.slug));
    onChange({ served: a.served.filter((s) => !hide.has(s) || s === a.mainCommune) });
  };

  return (
    <>
      <CommuneField label="البلدية الرئيسية" value={a.mainCommune} onChange={chooseMain} communes={communes} error={mainError} />
      {mainAdded && main ? (
        <Text
          accessibilityLiveRegion="polite"
          className="mt-2 px-1 text-right font-tajawal-medium text-[13px] leading-[20px] text-ob-teal">
          أضفنا {main.nameAr} تلقائياً إلى البلديات التي تخدمها، لأنها بلديتك الرئيسية.
        </Text>
      ) : null}

      <SectionLabel
        action={
          <View className="flex-row-reverse items-center gap-4">
            {!allVisibleSelected ? (
              <Pressable onPress={selectAllVisible} hitSlop={8} accessibilityRole="button">
                <Text className="font-tajawal-bold text-[14px] text-ob-terracotta">تحديد الكل</Text>
              </Pressable>
            ) : null}
            {anyRemovable ? (
              <Pressable onPress={clearVisible} hitSlop={8} accessibilityRole="button">
                <Text className="font-tajawal-bold text-[14px] text-ob-muted">إلغاء التحديد</Text>
              </Pressable>
            ) : null}
          </View>
        }>
        البلديات التي تخدمها
      </SectionLabel>

      <SearchField value={query} onChangeText={setQuery} />
      <Text
        accessibilityLiveRegion="polite"
        className="mb-2 mt-2 px-1 text-right font-tajawal-medium text-[13px] text-ob-muted">
        {`البلديات المحددة: ${served.size} من ${communes.length}`}
      </Text>

      <View
        className="overflow-hidden rounded-[16px] border py-1"
        style={{ borderColor: colors.ob.border, backgroundColor: colors.ob.card }}>
        {visible.length === 0 ? (
          <Text className="py-6 text-center font-tajawal-medium text-[14px] text-ob-muted">لا توجد بلدية بهذا الاسم</Text>
        ) : (
          visible.map((c) => {
            const isMain = c.slug === a.mainCommune;
            return (
              <CheckListRow
                key={c.slug}
                label={c.nameAr}
                detail={c.nameFr}
                checked={served.has(c.slug)}
                disabled={isMain}
                onPress={() => toggle(c.slug)}
                trailing={
                  isMain ? (
                    <View className="rounded-full bg-ob-tealSoft px-2 py-0.5">
                      <Text className="font-tajawal-bold text-[11.5px] text-ob-teal">الرئيسية</Text>
                    </View>
                  ) : null
                }
              />
            );
          })
        )}
      </View>
    </>
  );
}
