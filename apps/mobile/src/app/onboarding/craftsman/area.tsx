import { router } from 'expo-router';
import { useState } from 'react';

import { AreaEditor } from '@/components/onboarding/area-editor';
import { CatalogState } from '@/components/onboarding/catalog-state';
import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { CRAFTSMAN_TOTAL_STEPS, STEP_NUMBER, STEP_ROUTES, validateArea } from '@/lib/onboarding/craftsman-form';

/** Step 4: main commune and the communes served (Boumerdès). The main commune is always served. */
export default function CraftsmanAreaScreen() {
  const { draft, hydrated, update, catalog, catalogStatus, reloadCatalog, communeSlugs, serverErrors, setServerErrors } =
    useCraftsmanDraft();
  const a = draft.area;
  const [showErrors, setShowErrors] = useState(false);

  const errors = validateArea(a, catalog ? communeSlugs : undefined);
  const isValid = Object.keys(errors).length === 0;

  const change = (patch: Partial<typeof a>) => {
    update('area', patch);
    if (serverErrors.mainCommune || serverErrors.servedCommunes) {
      const { mainCommune: _a, servedCommunes: _b, ...rest } = serverErrors;
      setServerErrors(rest);
    }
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
        <AreaEditor
          value={a}
          onChange={change}
          communes={catalog?.communes ?? []}
          mainError={serverErrors.mainCommune ?? (showErrors ? errors.mainCommune : undefined)}
        />
      )}
    </OnboardingScreen>
  );
}
