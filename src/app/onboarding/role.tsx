import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { ClientRoleIcon, CraftsmanRoleIcon, RoleCard } from '@/components/onboarding/role-card';
import { CRAFTSMAN_TOTAL_STEPS } from '@/lib/onboarding/craftsman-form';
import { describeSaveError } from '@/lib/onboarding/errors';
import type { Role } from '@/lib/onboarding/onboarding-api';

/**
 * Step 1: role selection. Restores the role saved on the server (default "أبحث عن حرفي"), saves
 * the choice before moving on, and opens that role's flow.
 */
export default function RoleScreen() {
  const { state, chooseRole } = useOnboarding();
  const [picked, setPicked] = useState<Role | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state?.step === 'complete') return <Redirect href="/onboarding/welcome" />;

  const role: Role = picked ?? state?.role ?? 'client';

  const handleContinue = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      // Saved before moving on, so a restart resumes in the right flow.
      await chooseRole(role);
      router.push(role === 'craftsman' ? '/onboarding/craftsman' : '/onboarding/profile');
    } catch (err) {
      setError(describeSaveError(err, 'role'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <OnboardingScreen
      step={1}
      totalSteps={role === 'craftsman' ? CRAFTSMAN_TOTAL_STEPS : 2}
      footer={
        <>
          <ErrorBanner message={error} />
          <OnboardingButton label="متابعة" onPress={handleContinue} loading={saving} />
        </>
      }>
      <ScreenHeading title="مرحباً بك في Craft" subtitle="كيف تريد استخدام التطبيق؟" />

      <View accessibilityRole="radiogroup" className="gap-4">
        <RoleCard
          title="أبحث عن حرفي"
          description="اعثر على حرفيين موثوقين قربك"
          icon={<ClientRoleIcon />}
          selected={role === 'client'}
          onPress={() => setPicked('client')}
        />
        <RoleCard
          title="أنا حرفي"
          description="اعرض خدماتك واحصل على طلبات عمل"
          icon={<CraftsmanRoleIcon />}
          selected={role === 'craftsman'}
          onPress={() => setPicked('craftsman')}
        />
      </View>
    </OnboardingScreen>
  );
}
