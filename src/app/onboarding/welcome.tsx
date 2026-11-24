import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CraftBadge, SuccessCheck } from '@/components/onboarding/illustrations';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { OnboardingScreen } from '@/components/onboarding/onboarding-screen';

const CRAFTS = [
  { label: 'سباك', ios: 'wrench.and.screwdriver', material: 'plumbing' },
  { label: 'كهربائي', ios: 'bolt', material: 'bolt' },
  { label: 'دهان', ios: 'paintbrush.pointed', material: 'format_paint' },
  { label: 'نجار', ios: 'hammer', material: 'carpenter' },
] as const;

/**
 * Success screen. Onboarding is already saved; both actions leave for the client home
 * (the existing (tabs) index route) through the root layout's guards.
 */
export default function WelcomeScreen() {
  const { state, finishWelcome } = useOnboarding();

  // Android back from here goes forward to the app instead of into finished steps.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      finishWelcome();
      return true;
    });
    return () => sub.remove();
  }, [finishWelcome]);

  if (state && state.step !== 'complete') return <Redirect href="/onboarding" />;

  // Craftsman: "ابدأ الآن" leaves for the craftsman dashboard (via the root layout's guards).
  if (state?.role === 'craftsman') {
    return (
      <OnboardingScreen footer={<OnboardingButton label="ابدأ الآن" onPress={finishWelcome} />}>
        <View className="flex-1 justify-center">
          <SuccessCheck />
          <Animated.View entering={FadeInDown.delay(150).duration(400)} className="mt-4 gap-2">
            <Text
              accessibilityRole="header"
              className="text-center font-tajawal-extrabold text-[28px] leading-[40px] text-ob-text">
              تم إنشاء ملفك المهني!
            </Text>
            <Text className="px-6 text-center font-tajawal text-[16px] leading-[26px] text-ob-muted">
              أنت الآن جاهز لاستقبال طلبات العملاء
            </Text>
          </Animated.View>
        </View>
      </OnboardingScreen>
    );
  }

  const name = state?.profile?.firstName ?? '';

  return (
    <OnboardingScreen
      footer={
        <>
          <OnboardingButton label="ابدأ البحث" onPress={finishWelcome} />
          <OnboardingButton label="أكمل ملفي لاحقاً" variant="link" onPress={finishWelcome} />
        </>
      }>
      <View className="flex-1 justify-center">
        <SuccessCheck />
        <Animated.View entering={FadeInDown.delay(150).duration(400)} className="mt-4 gap-2">
          <Text
            accessibilityRole="header"
            className="text-center font-tajawal-extrabold text-[28px] leading-[40px] text-ob-text">
            {name ? `أهلاً ${name}!` : 'أهلاً بك!'}
          </Text>
          <Text className="px-6 text-center font-tajawal text-[16px] leading-[26px] text-ob-muted">
            حسابك جاهز، ابحث الآن عن الحرفي المناسب
          </Text>
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(300).duration(400)}
          className="mt-8 flex-row-reverse justify-center gap-5">
          {CRAFTS.map((craft) => (
            <CraftBadge key={craft.label} label={craft.label} ios={craft.ios} material={craft.material} />
          ))}
        </Animated.View>
      </View>
    </OnboardingScreen>
  );
}
