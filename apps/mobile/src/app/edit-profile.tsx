import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ClientScreen } from '@/components/directory/client-screen';
import { ToggleRow } from '@/components/onboarding/controls';
import { FieldCard, PhoneFieldCard, TextFieldCard } from '@/components/onboarding/form-field';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner } from '@/components/onboarding/onboarding-screen';
import { ApiRequestError } from '@/lib/api';
import { describeSaveError } from '@/lib/onboarding/errors';
import {
  formatBirthDate,
  isValidPhone,
  nationalPhone,
  serverErrorsToForm,
  validateProfile,
  type ProfileErrors,
  type ProfileForm,
} from '@/lib/onboarding/profile-form';

const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));

/**
 * Phase 5: the client edits their names and public phone, and whether craftsmen see it.
 * The birth date is shown but fixed after sign-up, because it decides the age checks.
 */
export default function EditClientProfileScreen() {
  const { state, saveClientEdits } = useOnboarding();
  const insets = useSafeAreaInsets();
  const saved = state?.profile;

  const [form, setForm] = useState<ProfileForm>({
    firstName: saved?.firstName ?? '',
    lastName: saved?.lastName ?? '',
    birthDate: saved?.birthDate ?? null,
    phone: saved?.publicPhone ?? '',
    showPhone: saved?.showPublicPhone ?? false,
  });
  const [serverErrors, setServerErrors] = useState<ProfileErrors>({});
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const errors = validateProfile(form);
  const isValid = Object.keys(errors).length === 0;
  const phoneValid = isValidPhone(form.phone);
  const shown = (field: keyof ProfileErrors) => serverErrors[field] ?? errors[field];

  const update = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setServerErrors({});
    setBanner(null);
  };

  const save = async () => {
    if (saving || !isValid) return;
    setSaving(true);
    try {
      const phone = form.phone.trim() ? nationalPhone(form.phone) : null;
      await saveClientEdits({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        publicPhone: phone,
        showPublicPhone: phone !== null && form.showPhone,
      });
      back();
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 422) setServerErrors(serverErrorsToForm(err.fields));
      else setBanner(describeSaveError(err, 'client_profile_edit'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ClientScreen title="الملف الشخصي" onBack={back}>
      <ScrollView contentContainerClassName="gap-3 px-5 pb-6 pt-4" keyboardShouldPersistTaps="handled">
        <TextFieldCard
          label="الاسم"
          icon={{ ios: 'person', material: 'person' }}
          value={form.firstName}
          onChangeText={(v) => update('firstName', v)}
          autoComplete="given-name"
          textContentType="givenName"
          maxLength={50}
          error={shown('firstName')}
        />
        <TextFieldCard
          label="اللقب"
          icon={{ ios: 'person', material: 'person' }}
          value={form.lastName}
          onChangeText={(v) => update('lastName', v)}
          autoComplete="family-name"
          textContentType="familyName"
          maxLength={50}
          error={shown('lastName')}
        />
        {form.birthDate ? (
          <FieldCard label="تاريخ الميلاد" icon={{ ios: 'calendar', material: 'calendar_month' }}>
            <Text className="text-right font-tajawal-bold text-[16px] text-ob-muted" style={{ writingDirection: 'ltr' }}>
              {formatBirthDate(form.birthDate)}
            </Text>
          </FieldCard>
        ) : null}
        <PhoneFieldCard
          label="رقم الهاتف العام (اختياري)"
          value={form.phone}
          onChangeText={(v) => {
            update('phone', v);
            // Visibility needs a valid number; clearing the number turns it off.
            if (!isValidPhone(v)) update('showPhone', false);
          }}
          error={form.phone.trim() ? shown('phone') : undefined}
        />
        <Text className="px-1 text-right font-tajawal text-[13px] leading-[21px] text-ob-muted">
          رقم منفصل عن رقم تسجيل الدخول، يظهر للحرفيين فقط إذا اخترت ذلك
        </Text>
        <ToggleRow
          label="إظهار رقمي في ملفي"
          value={form.showPhone && phoneValid}
          onValueChange={(v) => update('showPhone', v)}
          disabled={!phoneValid}
          hint={phoneValid ? undefined : 'أدخل رقم هاتف صحيحاً أولاً'}
        />
      </ScrollView>

      <View className="gap-2 px-5 pt-2" style={{ paddingBottom: Math.max(insets.bottom, 16) + 4 }}>
        <ErrorBanner message={banner} />
        <OnboardingButton label="حفظ" onPress={save} loading={saving} disabled={!saved || !isValid} />
      </View>
    </ClientScreen>
  );
}
