import { router } from 'expo-router';
import { useState } from 'react';

import { CatalogState } from '@/components/onboarding/catalog-state';
import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { CraftsEditor } from '@/components/onboarding/crafts-editor';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { CRAFTSMAN_TOTAL_STEPS, STEP_NUMBER, STEP_ROUTES, validateCrafts } from '@/lib/onboarding/craftsman-form';

/** Step 3: one primary craft (required), optional extra specialties, and a typed name for "أخرى". */
export default function CraftsmanCraftsScreen() {
  const { draft, hydrated, update, catalog, catalogStatus, reloadCatalog, craftSlugs, serverErrors, setServerErrors } =
    useCraftsmanDraft();
  const c = draft.crafts;
  const [showErrors, setShowErrors] = useState(false);

  const errors = validateCrafts(c, catalog ? craftSlugs : undefined);
  const isValid = Object.keys(errors).length === 0;
  const serverBanner = serverErrors.primaryCraft ?? serverErrors.specialties;

  const change = (patch: Partial<typeof c>) => {
    update('crafts', patch);
    if (serverErrors.primaryCraft || serverErrors.specialties || serverErrors.otherCraftName) {
      const { primaryCraft: _a, specialties: _b, otherCraftName: _c, ...rest } = serverErrors;
      setServerErrors(rest);
    }
  };

  const handleContinue = () => {
    if (!isValid) {
      setShowErrors(true);
      return;
    }
    router.push(STEP_ROUTES.area);
  };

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
        <CraftsEditor
          value={c}
          onChange={change}
          crafts={catalog?.crafts ?? []}
          primaryError={showErrors ? errors.primary : undefined}
          otherError={serverErrors.otherCraftName ?? (showErrors || c.otherName ? errors.otherName : undefined)}
          onOtherBlur={() => setShowErrors(true)}
        />
      )}
    </OnboardingScreen>
  );
}
