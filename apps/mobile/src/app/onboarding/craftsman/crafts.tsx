import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CatalogState } from '@/components/onboarding/catalog-state';
import { Chip, CraftTile, SectionLabel } from '@/components/onboarding/craftsman-controls';
import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { TextFieldCard } from '@/components/onboarding/form-field';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import {
  CRAFTSMAN_TOTAL_STEPS,
  needsOtherName,
  STEP_NUMBER,
  STEP_ROUTES,
  validateCrafts,
} from '@/lib/onboarding/craftsman-form';

const COLUMNS = 3;

/** Step 3: one primary craft (required), optional extra specialties, and a typed name for "أخرى". */
export default function CraftsmanCraftsScreen() {
  const { draft, hydrated, update, catalog, catalogStatus, reloadCatalog, craftSlugs, serverErrors, setServerErrors } =
    useCraftsmanDraft();
  const c = draft.crafts;
  const [showErrors, setShowErrors] = useState(false);

  const errors = validateCrafts(c, catalog ? craftSlugs : undefined);
  const isValid = Object.keys(errors).length === 0;
  const serverBanner = serverErrors.primaryCraft ?? serverErrors.specialties;
  const otherError = serverErrors.otherCraftName ?? (showErrors || c.otherName ? errors.otherName : undefined);

  const clearServer = () => {
    if (serverErrors.primaryCraft || serverErrors.specialties || serverErrors.otherCraftName) {
      const { primaryCraft: _a, specialties: _b, otherCraftName: _c, ...rest } = serverErrors;
      setServerErrors(rest);
    }
  };

  const choosePrimary = (slug: string) => {
    update('crafts', { primary: slug, specialties: c.specialties.filter((s) => s !== slug) });
    clearServer();
  };
  const toggleSpecialty = (slug: string) => {
    update('crafts', {
      specialties: c.specialties.includes(slug) ? c.specialties.filter((s) => s !== slug) : [...c.specialties, slug],
    });
    clearServer();
  };

  const handleContinue = () => {
    if (!isValid) {
      setShowErrors(true);
      return;
    }
    router.push(STEP_ROUTES.area);
  };

  const crafts = catalog?.crafts ?? [];
  const rows: (typeof crafts)[] = [];
  for (let i = 0; i < crafts.length; i += COLUMNS) rows.push(crafts.slice(i, i + COLUMNS));

  return (
    <OnboardingScreen
      step={STEP_NUMBER.crafts}
      totalSteps={CRAFTSMAN_TOTAL_STEPS}
      onBack={() => (router.canGoBack() ? router.back() : router.replace(STEP_ROUTES.info))}
      footer={
        <>
          <ErrorBanner message={serverBanner ?? null} />
          <OnboardingButton label="متابعة" onPress={handleContinue} disabled={!hydrated || !catalog || !isValid} />
        </>
      }>
      <ScreenHeading title="ما هي حرفتك؟" subtitle="اختر المجال الذي تتقنه" />

      {catalogStatus !== 'ready' ? (
        <CatalogState status={catalogStatus} onRetry={reloadCatalog} />
      ) : (
        <>
          <View accessibilityRole="radiogroup" accessibilityLabel="الحرفة الرئيسية" className="gap-3">
            {rows.map((row, r) => (
              <View key={r} className="flex-row-reverse gap-3">
                {row.map((craft) => (
                  <CraftTile
                    key={craft.slug}
                    slug={craft.slug}
                    label={craft.nameAr}
                    selected={c.primary === craft.slug}
                    onPress={() => choosePrimary(craft.slug)}
                  />
                ))}
                {/* Keep the last row's tiles the same width as the others. */}
                {Array.from({ length: COLUMNS - row.length }, (_, i) => (
                  <View key={`pad-${i}`} className="flex-1" />
                ))}
              </View>
            ))}
          </View>
          {showErrors && errors.primary ? (
            <Text accessibilityRole="alert" className="mt-2 px-1 text-right font-tajawal-medium text-[13px] text-ob-danger">
              {errors.primary}
            </Text>
          ) : null}

          <SectionLabel>التخصصات الإضافية (اختياري)</SectionLabel>
          <Text className="-mt-1 mb-3 px-1 text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">
            {c.primary ? 'اختر مجالات أخرى تعمل فيها أيضاً' : 'اختر حرفتك الرئيسية أولاً'}
          </Text>
          <View className="flex-row-reverse flex-wrap gap-2">
            {crafts
              .filter((craft) => craft.slug !== c.primary)
              .map((craft) => (
                <Chip
                  key={craft.slug}
                  label={craft.nameAr}
                  selected={c.specialties.includes(craft.slug)}
                  onPress={() => toggleSpecialty(craft.slug)}
                  disabled={!c.primary}
                />
              ))}
          </View>

          {needsOtherName(c) ? (
            <View className="mt-5">
              <TextFieldCard
                label="اسم حرفتك"
                icon={{ ios: 'pencil', material: 'edit' }}
                value={c.otherName}
                onChangeText={(v) => {
                  update('crafts', { otherName: v });
                  clearServer();
                }}
                onBlur={() => setShowErrors(true)}
                placeholder="مثال: صيانة المسابح"
                maxLength={50}
                error={otherError}
              />
            </View>
          ) : null}
        </>
      )}
    </OnboardingScreen>
  );
}
