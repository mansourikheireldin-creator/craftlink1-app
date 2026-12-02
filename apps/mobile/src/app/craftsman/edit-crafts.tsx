import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen } from '@/components/directory/client-screen';
import { CatalogState } from '@/components/onboarding/catalog-state';
import { CraftsEditor } from '@/components/onboarding/crafts-editor';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { ApiRequestError } from '@/lib/api';
import { useLoad } from '@/lib/directory';
import { needsOtherName, serverMessage, validateCrafts, type CraftsmanDraft } from '@/lib/onboarding/craftsman-form';
import { describeSaveError } from '@/lib/onboarding/errors';
import { fetchCatalog } from '@/lib/onboarding/onboarding-api';

const back = () => (router.canGoBack() ? router.back() : router.replace('/craftsman/more'));

/** Phase 5: edit the primary craft and specialties after onboarding. */
export default function EditCraftsScreen() {
  const { state, saveCrafts } = useOnboarding();
  const insets = useSafeAreaInsets();
  const c = state?.craftsman;
  const catalog = useLoad('catalog', fetchCatalog);

  const [crafts, setCrafts] = useState<CraftsmanDraft['crafts']>({
    primary: c?.primaryCraft.slug ?? null,
    specialties: c?.specialties ?? [],
    otherName: c?.otherCraftName ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [otherServerError, setOtherServerError] = useState<string | undefined>();

  const craftSlugs = catalog.data ? new Set(catalog.data.crafts.map((x) => x.slug)) : undefined;
  const errors = validateCrafts(crafts, craftSlugs);
  const valid = Object.keys(errors).length === 0;

  const save = async () => {
    if (saving || !valid || !crafts.primary) return;
    setSaving(true);
    setBanner(null);
    try {
      await saveCrafts({
        primaryCraft: crafts.primary,
        specialties: crafts.specialties.filter((s) => s !== crafts.primary),
        otherCraftName: needsOtherName(crafts) ? crafts.otherName.replace(/\s+/g, ' ').trim() : null,
      });
      back();
    } catch (err) {
      const field = err instanceof ApiRequestError && err.status === 422 ? err.fields[0] : undefined;
      if (field?.field === 'otherCraftName') setOtherServerError(serverMessage(field.field, field.code));
      else if (field) setBanner(serverMessage(field.field, field.code));
      else setBanner(describeSaveError(err, 'crafts'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ClientScreen title="حرفتي وتخصصاتي" onBack={back}>
      <ScrollView contentContainerClassName="px-5 pb-6" keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <ScreenHeading title="ما هي حرفتك؟" subtitle="يجدك العملاء من خلال حرفتك وتخصصاتك" />
        {catalog.data ? (
          <CraftsEditor
            value={crafts}
            onChange={(patch) => {
              setCrafts((x) => ({ ...x, ...patch }));
              setOtherServerError(undefined);
            }}
            crafts={catalog.data.crafts}
            primaryError={errors.primary}
            otherError={otherServerError ?? (crafts.otherName ? errors.otherName : undefined)}
          />
        ) : (
          <CatalogState status={catalog.error ? 'error' : 'loading'} onRetry={catalog.reload} />
        )}
      </ScrollView>

      <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        <ErrorBanner message={banner} />
        <OnboardingButton label="حفظ" onPress={save} loading={saving} disabled={!c || !catalog.data || !valid} />
      </View>
    </ClientScreen>
  );
}
