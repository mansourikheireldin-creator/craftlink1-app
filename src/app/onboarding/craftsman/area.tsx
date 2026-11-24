import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

import { BirthDateSheet } from '@/components/onboarding/birth-date-sheet';
import { CatalogState } from '@/components/onboarding/catalog-state';
import { CheckListRow, SectionLabel } from '@/components/onboarding/craftsman-controls';
import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { FieldCard } from '@/components/onboarding/form-field';
import { Icon } from '@/components/onboarding/icon';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import {
  CRAFTSMAN_TOTAL_STEPS,
  normalizeSearch,
  STEP_NUMBER,
  STEP_ROUTES,
  validateArea,
} from '@/lib/onboarding/craftsman-form';
import type { CatalogCommune } from '@/lib/onboarding/onboarding-api';

const inputReset = Platform.select<object>({ web: { outlineStyle: 'none' }, default: {} });

function SearchField({ value, onChangeText }: { value: string; onChangeText: (v: string) => void }) {
  return (
    <View
      className="min-h-[48px] flex-row-reverse items-center gap-2 rounded-[14px] border px-3"
      style={{ borderColor: colors.ob.border, backgroundColor: colors.ob.card }}>
      <Icon ios="magnifyingglass" material="search" size={20} color={colors.ob.muted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="ابحث عن بلدية… (عربي أو Français)"
        placeholderTextColor={colors.ob.muted}
        accessibilityLabel="ابحث عن بلدية"
        autoCorrect={false}
        className="h-[44px] flex-1 p-0 font-tajawal-medium text-[15px] text-ob-text"
        style={[{ textAlign: 'right', writingDirection: 'rtl' }, inputReset]}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="مسح البحث">
          <Icon ios="xmark.circle.fill" material="cancel" size={18} color={colors.ob.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const matches = (c: CatalogCommune, q: string) =>
  !q || normalizeSearch(c.nameAr).includes(q) || normalizeSearch(c.nameFr).includes(q);

/** Step 4: main commune and the communes served (Boumerdès). The main commune is always served. */
export default function CraftsmanAreaScreen() {
  const { draft, hydrated, update, catalog, catalogStatus, reloadCatalog, communeSlugs, serverErrors, setServerErrors } =
    useCraftsmanDraft();
  const a = draft.area;
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetQuery, setSheetQuery] = useState('');
  const [query, setQuery] = useState('');
  const [mainAdded, setMainAdded] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const communes = catalog?.communes ?? [];
  const errors = validateArea(a, catalog ? communeSlugs : undefined);
  const isValid = Object.keys(errors).length === 0;
  const main = communes.find((c) => c.slug === a.mainCommune) ?? null;
  // The main commune always counts as served, even before it is in the list.
  const served = new Set(a.served);
  if (a.mainCommune) served.add(a.mainCommune);

  const q = normalizeSearch(query);
  const visible = communes.filter((c) => matches(c, q));
  const sheetQ = normalizeSearch(sheetQuery);
  const sheetList = communes.filter((c) => matches(c, sheetQ));
  const visibleSelectable = visible.filter((c) => c.slug !== a.mainCommune);
  const allVisibleSelected = visibleSelectable.length > 0 && visibleSelectable.every((c) => served.has(c.slug));
  const anyRemovable = [...served].some((s) => s !== a.mainCommune);

  const clearServer = () => {
    if (serverErrors.mainCommune || serverErrors.servedCommunes) {
      const { mainCommune: _a, servedCommunes: _b, ...rest } = serverErrors;
      setServerErrors(rest);
    }
  };

  const chooseMain = (slug: string) => {
    const added = !a.served.includes(slug);
    update('area', { mainCommune: slug, served: added ? [slug, ...a.served] : a.served });
    setMainAdded(added);
    setSheetOpen(false);
    setSheetQuery('');
    clearServer();
  };
  const toggle = (slug: string) => {
    update('area', { served: served.has(slug) ? a.served.filter((s) => s !== slug) : [...a.served, slug] });
    clearServer();
  };
  const selectAllVisible = () => {
    const next = new Set(a.served);
    visible.forEach((c) => next.add(c.slug));
    update('area', { served: [...next] });
    clearServer();
  };
  const clearVisible = () => {
    // Clears what the search shows (everything when there is no search), keeping the main commune.
    const hide = new Set(visible.map((c) => c.slug));
    update('area', { served: a.served.filter((s) => !hide.has(s) || s === a.mainCommune) });
  };

  const handleContinue = () => {
    if (!isValid) {
      setShowErrors(true);
      return;
    }
    // Make sure the saved list contains the main commune (the server adds it too).
    if (a.mainCommune && !a.served.includes(a.mainCommune)) update('area', { served: [a.mainCommune, ...a.served] });
    router.push(STEP_ROUTES.hours);
  };

  return (
    <OnboardingScreen
      step={STEP_NUMBER.area}
      totalSteps={CRAFTSMAN_TOTAL_STEPS}
      onBack={() => (router.canGoBack() ? router.back() : router.replace(STEP_ROUTES.crafts))}
      footer={
        <>
          <ErrorBanner message={serverErrors.servedCommunes ?? null} />
          <OnboardingButton label="متابعة" onPress={handleContinue} disabled={!hydrated || !catalog || !isValid} />
        </>
      }>
      <ScreenHeading title="أين تقدم خدماتك؟" subtitle="حدد البلديات التي تستطيع الوصول إليها" />

      {catalogStatus !== 'ready' ? (
        <CatalogState status={catalogStatus} onRetry={reloadCatalog} />
      ) : (
        <>
          <FieldCard
            label="البلدية الرئيسية"
            icon={{ ios: 'mappin.and.ellipse', material: 'location_on' }}
            error={serverErrors.mainCommune ?? (showErrors ? errors.mainCommune : undefined)}
            focused={sheetOpen}
            onPress={() => setSheetOpen(true)}
            accessibilityLabel={`البلدية الرئيسية، ${main ? main.nameAr : 'غير محددة'}`}
            accessibilityHint="يفتح قائمة البلديات">
            <View className="flex-row-reverse items-center justify-between">
              <Text
                className="text-right font-tajawal-bold text-[16px]"
                style={{ color: main ? colors.ob.text : colors.ob.muted }}>
                {main ? `${main.nameAr} · ${main.nameFr}` : 'اختر بلديتك'}
              </Text>
              <Icon ios="chevron.down" material="expand_more" size={18} color={colors.ob.muted} />
            </View>
          </FieldCard>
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
              <Text className="py-6 text-center font-tajawal-medium text-[14px] text-ob-muted">
                لا توجد بلدية بهذا الاسم
              </Text>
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
      )}

      <BirthDateSheet
        visible={sheetOpen}
        title="البلدية الرئيسية"
        onConfirm={() => setSheetOpen(false)}
        onCancel={() => setSheetOpen(false)}>
        <View className="pb-2">
          <SearchField value={sheetQuery} onChangeText={setSheetQuery} />
          <ScrollView style={{ maxHeight: 360 }} className="mt-2" keyboardShouldPersistTaps="handled">
            <View accessibilityRole="radiogroup">
              {sheetList.map((c) => {
                const selected = c.slug === a.mainCommune;
                return (
                  <Pressable
                    key={c.slug}
                    onPress={() => chooseMain(c.slug)}
                    accessibilityRole="radio"
                    accessibilityLabel={`${c.nameAr}، ${c.nameFr}`}
                    accessibilityState={{ checked: selected }}
                    className="min-h-[48px] flex-row-reverse items-center gap-3 rounded-[12px] px-3 active:bg-ob-tealSoft"
                    style={selected ? { backgroundColor: colors.ob.tealSoft } : undefined}>
                    <Text className="flex-1 text-right font-tajawal-bold text-[15px] text-ob-text">{c.nameAr}</Text>
                    <Text className="font-tajawal text-[13px] text-ob-muted">{c.nameFr}</Text>
                    {selected ? <Icon ios="checkmark" material="check" size={18} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </BirthDateSheet>
    </OnboardingScreen>
  );
}
