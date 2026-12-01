import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen } from '@/components/directory/client-screen';
import { AreaEditor } from '@/components/onboarding/area-editor';
import { CatalogState } from '@/components/onboarding/catalog-state';
import { HoursEditor } from '@/components/onboarding/hours-editor';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { ApiRequestError } from '@/lib/api';
import { useLoad } from '@/lib/directory';
import {
  hoursFromSaved,
  serverMessage,
  toAreaHoursPayload,
  validateArea,
  validateHours,
  type CraftsmanDraft,
} from '@/lib/onboarding/craftsman-form';
import { describeSaveError } from '@/lib/onboarding/errors';
import { fetchCatalog } from '@/lib/onboarding/onboarding-api';

const back = () => (router.canGoBack() ? router.back() : router.replace('/craftsman/more'));

/** Phase 5: edit the main commune, the communes served and the working hours after onboarding. */
export default function EditAreaHoursScreen() {
  const { state, saveAreaHours } = useOnboarding();
  const insets = useSafeAreaInsets();
  const c = state?.craftsman;
  const catalog = useLoad('catalog', fetchCatalog);

  const [area, setArea] = useState<CraftsmanDraft['area']>({
    mainCommune: c?.mainCommune.slug ?? null,
    served: c?.servedCommunes ?? [],
  });
  const [hours, setHours] = useState(() => hoursFromSaved(c?.workingHours ?? [], c?.availableNow ?? false));
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [mainError, setMainError] = useState<string | undefined>();

  const communeSlugs = catalog.data ? new Set(catalog.data.communes.map((x) => x.slug)) : undefined;
  const areaErrors = validateArea(area, communeSlugs);
  const valid = Object.keys(areaErrors).length === 0 && Object.keys(validateHours(hours)).length === 0;

  const save = async () => {
    if (saving || !valid) return;
    setSaving(true);
    setBanner(null);
    setMainError(undefined);
    try {
      await saveAreaHours(toAreaHoursPayload(area, hours));
      back();
    } catch (err) {
      const field = err instanceof ApiRequestError && err.status === 422 ? err.fields[0] : undefined;
      if (field?.field === 'mainCommune') setMainError(serverMessage(field.field, field.code));
      else if (field) setBanner(serverMessage(field.field, field.code));
      else setBanner(describeSaveError(err, 'area_hours'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ClientScreen title="البلديات وأوقات العمل" onBack={back}>
      <ScrollView contentContainerClassName="px-5 pb-6" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeading title="أين ومتى تعمل؟" subtitle="يرى العملاء هذه المعلومات في ملفك" />
        {catalog.data ? (
          <AreaEditor
            value={area}
            onChange={(patch) => {
              setArea((a) => ({ ...a, ...patch }));
              setMainError(undefined);
            }}
            communes={catalog.data.communes}
            mainError={mainError ?? areaErrors.mainCommune}
          />
        ) : (
          <CatalogState status={catalog.error ? 'error' : 'loading'} onRetry={catalog.reload} />
        )}
        <HoursEditor value={hours} onChange={(patch) => setHours((h) => ({ ...h, ...patch }))} />
      </ScrollView>

      <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        <ErrorBanner message={banner} />
        <OnboardingButton label="حفظ" onPress={save} loading={saving} disabled={!c || !catalog.data || !valid} />
      </View>
    </ClientScreen>
  );
}
