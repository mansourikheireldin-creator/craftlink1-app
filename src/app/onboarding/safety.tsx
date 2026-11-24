import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { CheckboxRow } from '@/components/onboarding/controls';
import { Icon } from '@/components/onboarding/icon';
import { SafetyIllustration } from '@/components/onboarding/illustrations';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import { describeSaveError } from '@/lib/onboarding/errors';

const TIPS = [
  {
    text: 'أخبر أحد والديك أو وليّ أمرك قبل دعوة حرفي إلى المنزل',
    icon: { ios: 'person.2', material: 'group' },
  },
  {
    text: 'تواصل مع الحرفيين عبر المحادثة داخل التطبيق',
    icon: { ios: 'bubble.left.and.bubble.right', material: 'forum' },
  },
  {
    text: 'يمكنك الإبلاغ عن أي حرفي أو حظره في أي وقت',
    icon: { ios: 'checkmark.shield', material: 'verified_user' },
  },
] as const;

/** Safety notice, shown only to clients aged 15–17. The acknowledgement is stored server-side. */
export default function SafetyScreen() {
  const { state, acknowledgeSafety, retry } = useOnboarding();
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state?.step === 'complete') return <Redirect href="/onboarding/welcome" />;
  // Adults and users without a saved profile never see this screen.
  if (state && state.step !== 'safety_notice') return <Redirect href="/onboarding" />;

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/onboarding/profile'));

  const handleAccept = async () => {
    if (saving || !checked) return;
    setSaving(true);
    setError(null);
    try {
      const next = await acknowledgeSafety();
      if (next.step === 'complete') router.replace('/onboarding/welcome');
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 409) {
        // The server's view differs (e.g. birth date changed elsewhere): resync and reroute.
        retry();
      } else {
        setError(describeSaveError(err, 'safety_acknowledgement'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingScreen
      step={2}
      onBack={goBack}
      footer={
        <>
          <ErrorBanner message={error} />
          <OnboardingButton label="موافق، متابعة" onPress={handleAccept} loading={saving} disabled={!checked} />
        </>
      }>
      <SafetyIllustration />
      <ScreenHeading title="سلامتك تهمنا" subtitle="نصائح قبل التعامل مع الحرفيين" center />

      <View className="gap-3">
        {TIPS.map((tip) => (
          <View
            key={tip.text}
            accessible
            className="min-h-[76px] flex-row-reverse items-center gap-4 rounded-[16px] border bg-white px-4 py-3"
            style={{ borderColor: colors.ob.border, boxShadow: '0px 2px 8px rgba(120, 84, 40, 0.07)' }}>
            <Icon ios={tip.icon.ios} material={tip.icon.material} size={30} />
            <Text className="flex-1 text-right font-tajawal-medium text-[15px] leading-[24px] text-ob-text">
              {tip.text}
            </Text>
          </View>
        ))}
      </View>

      <View className="mt-4">
        <CheckboxRow label="قرأت النصائح وفهمتها" checked={checked} onChange={setChecked} />
      </View>
    </OnboardingScreen>
  );
}
