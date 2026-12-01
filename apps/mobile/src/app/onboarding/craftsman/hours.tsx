import { router } from 'expo-router';
import { Text, View } from 'react-native';

import { ToggleRow } from '@/components/onboarding/controls';
import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { HoursEditor } from '@/components/onboarding/hours-editor';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { CRAFTSMAN_TOTAL_STEPS, STEP_NUMBER, STEP_ROUTES, validateHours } from '@/lib/onboarding/craftsman-form';

/**
 * Step 5: working days (Saturday first), hours per day or the same hours every day, and the
 * "متاح الآن" switch, which is saved separately from the weekly hours.
 */
export default function CraftsmanHoursScreen() {
  const { draft, hydrated, update, serverErrors, setServerErrors } = useCraftsmanDraft();
  const h = draft.hours;
  const isValid = Object.keys(validateHours(h)).length === 0;

  const change = (patch: Partial<typeof h>) => {
    update('hours', patch);
    if (serverErrors.workingHours || serverErrors.availableNow) {
      const { workingHours: _a, availableNow: _b, ...rest } = serverErrors;
      setServerErrors(rest);
    }
  };

  return (
    <OnboardingScreen
      step={STEP_NUMBER.hours}
      totalSteps={CRAFTSMAN_TOTAL_STEPS}
      onBack={() => (router.canGoBack() ? router.back() : router.replace(STEP_ROUTES.area))}
      footer={
        <>
          <ErrorBanner message={serverErrors.workingHours ?? null} />
          <OnboardingButton
            label="متابعة"
            onPress={() => router.push(STEP_ROUTES.profile)}
            disabled={!hydrated || !isValid}
          />
        </>
      }>
      <ScreenHeading title="متى تعمل؟" subtitle="حدد أوقات استقبال طلبات العملاء" />

      <HoursEditor value={h} onChange={change} />

      <View
        className="mt-5 rounded-[16px] border px-4 py-2"
        style={{
          borderColor: h.availableNow ? colors.ob.teal : colors.ob.border,
          backgroundColor: h.availableNow ? colors.ob.tealSoft : colors.ob.card,
        }}>
        <ToggleRow label="متاح الآن" value={h.availableNow} onValueChange={(v) => change({ availableNow: v })} />
        <Text className="pb-2 text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">
          يظهر للعملاء أنك تستقبل الطلبات الآن، بغض النظر عن ساعات العمل
        </Text>
      </View>
    </OnboardingScreen>
  );
}
