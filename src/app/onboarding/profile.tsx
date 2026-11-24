import { useAuth, useUser } from '@clerk/expo';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BirthDatePicker } from '@/components/onboarding/birth-date-picker';
import { ToggleRow } from '@/components/onboarding/controls';
import { FieldCard, PhoneFieldCard, TextFieldCard } from '@/components/onboarding/form-field';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import { ApiRequestError } from '@/lib/api';
import { describeSaveError } from '@/lib/onboarding/errors';
import { clearDraft, loadDraft, saveDraft } from '@/lib/onboarding/local-store';
import {
  EMPTY_FORM,
  formatBirthDate,
  fromIsoDate,
  isValidPhone,
  nationalPhone,
  serverErrorsToForm,
  toIsoDate,
  validateProfile,
  type ProfileErrors,
  type ProfileField,
  type ProfileForm,
} from '@/lib/onboarding/profile-form';

const DRAFT_SAVE_DELAY_MS = 400;

function yearsAgo(years: number, from = new Date()): Date {
  return new Date(from.getFullYear() - years, from.getMonth(), from.getDate(), 12);
}

/**
 * Step 2: personal information. The birth-date picker (screen 3) and the age error (screen 4)
 * are states of this screen. Unsaved input is kept as an encrypted on-device draft.
 */
export default function ProfileScreen() {
  const { userId } = useAuth();
  const { user } = useUser();
  const { state, submitProfile, retry } = useOnboarding();

  const [form, setForm] = useState<ProfileForm>(EMPTY_FORM);
  const [hydrated, setHydrated] = useState(false);
  const [touched, setTouched] = useState<Partial<Record<ProfileField, boolean>>>({});
  const [serverErrors, setServerErrors] = useState<ProfileErrors>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  // Prefill once: on-device draft, else what the server already has, else the Clerk name.
  useEffect(() => {
    if (!userId || hydrated) return;
    let cancelled = false;
    void loadDraft(userId).then((draft) => {
      if (cancelled) return;
      const saved = state?.profile;
      setForm(
        draft ??
          (saved
            ? {
                firstName: saved.firstName,
                lastName: saved.lastName,
                birthDate: saved.birthDate,
                phone: saved.publicPhone ?? '',
                showPhone: saved.showPublicPhone,
              }
            : { ...EMPTY_FORM, firstName: user?.firstName ?? '', lastName: user?.lastName ?? '' }),
      );
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userId, hydrated, state?.profile, user?.firstName, user?.lastName]);

  // Keep the draft in step with the form so backgrounding or a restart loses nothing.
  useEffect(() => {
    if (!userId || !hydrated) return;
    const timer = setTimeout(() => void saveDraft(userId, form), DRAFT_SAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [userId, hydrated, form]);

  if (state && state.role !== 'client') return <Redirect href="/onboarding/role" />;
  if (state?.step === 'complete') return <Redirect href="/onboarding/welcome" />;

  const today = new Date();
  const errors = validateProfile(form, today);
  const visibleError = (field: ProfileField) =>
    serverErrors[field] ?? (touched[field] ? errors[field] : undefined);
  const isValid = Object.keys(errors).length === 0;
  const phoneValid = isValidPhone(form.phone);

  const update = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (key in serverErrors) {
      setServerErrors((current) => {
        const next = { ...current };
        delete next[key as ProfileField];
        return next;
      });
    }
    setBanner(null);
  };
  const touch = (field: ProfileField) => setTouched((t) => ({ ...t, [field]: true }));

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/onboarding/role'));

  const handleSubmit = async () => {
    if (saving || !isValid || !form.birthDate) return;
    setSaving(true);
    setBanner(null);
    try {
      const phone = form.phone.trim() ? nationalPhone(form.phone) : null;
      const next = await submitProfile({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        birthDate: form.birthDate,
        publicPhone: phone,
        showPublicPhone: phone !== null && form.showPhone,
      });
      if (userId) void clearDraft(userId);
      if (next.step === 'safety_notice') router.push('/onboarding/safety');
      else if (next.step === 'complete') router.replace('/onboarding/welcome');
    } catch (err) {
      if (err instanceof ApiRequestError && err.status === 422) {
        setServerErrors(serverErrorsToForm(err.fields));
        setTouched({ firstName: true, lastName: true, birthDate: true, phone: true });
      } else if (err instanceof ApiRequestError && err.status === 409) {
        // The server moved on (e.g. finished in another session): resync and route from there.
        retry();
      } else {
        setBanner(describeSaveError(err, 'client_profile'));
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
          <ErrorBanner message={banner} />
          <OnboardingButton label="متابعة" onPress={handleSubmit} loading={saving} disabled={!isValid || !hydrated} />
        </>
      }>
      <ScreenHeading title="عرّفنا بنفسك" subtitle="هذه المعلومات تساعد الحرفيين على التعرف عليك" />

      <View className="gap-3">
        <TextFieldCard
          label="الاسم"
          icon={{ ios: 'person', material: 'person' }}
          value={form.firstName}
          onChangeText={(v) => update('firstName', v)}
          onBlur={() => touch('firstName')}
          placeholder="محمد"
          autoComplete="given-name"
          textContentType="givenName"
          maxLength={50}
          returnKeyType="next"
          error={visibleError('firstName')}
        />
        <TextFieldCard
          label="اللقب"
          icon={{ ios: 'person', material: 'person' }}
          value={form.lastName}
          onChangeText={(v) => update('lastName', v)}
          onBlur={() => touch('lastName')}
          placeholder="بن علي"
          autoComplete="family-name"
          textContentType="familyName"
          maxLength={50}
          error={visibleError('lastName')}
        />
        <FieldCard
          label="تاريخ الميلاد"
          icon={{ ios: 'calendar', material: 'calendar_month' }}
          error={visibleError('birthDate')}
          focused={pickerOpen}
          onPress={() => setPickerOpen(true)}
          accessibilityLabel={`تاريخ الميلاد، ${form.birthDate ? formatBirthDate(form.birthDate) : 'غير محدد'}`}
          accessibilityHint="يفتح منتقي التاريخ">
          <Text
            className="text-right font-tajawal-bold text-[16px]"
            style={{ color: form.birthDate ? colors.ob.text : colors.ob.muted, writingDirection: 'ltr' }}>
            {form.birthDate ? formatBirthDate(form.birthDate) : 'يوم/شهر/سنة'}
          </Text>
        </FieldCard>
        <PhoneFieldCard
          label="رقم الهاتف العام (اختياري)"
          value={form.phone}
          onChangeText={(v) => {
            update('phone', v);
            // Visibility needs a valid number; clearing the number turns it off.
            if (!isValidPhone(v)) update('showPhone', false);
          }}
          onBlur={() => touch('phone')}
          error={visibleError('phone')}
        />
      </View>

      <Text className="mt-3 px-1 text-right font-tajawal text-[13px] leading-[21px] text-ob-muted">
        رقم منفصل عن رقم تسجيل الدخول، يظهر للحرفيين فقط إذا اخترت ذلك
      </Text>

      <View className="mt-2">
        <ToggleRow
          label="إظهار رقمي في ملفي"
          value={form.showPhone && phoneValid}
          onValueChange={(v) => update('showPhone', v)}
          disabled={!phoneValid}
          hint={phoneValid ? undefined : 'أدخل رقم هاتف صحيحاً أولاً'}
        />
      </View>

      <BirthDatePicker
        visible={pickerOpen}
        initialDate={form.birthDate ? fromIsoDate(form.birthDate) : yearsAgo(18, today)}
        minimumDate={yearsAgo(120, today)}
        maximumDate={today}
        onConfirm={(date) => {
          setPickerOpen(false);
          update('birthDate', toIsoDate(date));
          // Show the age result straight away (screen 4).
          touch('birthDate');
        }}
        onCancel={() => setPickerOpen(false)}
      />
    </OnboardingScreen>
  );
}
