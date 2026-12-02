import { useUser } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { BirthDatePicker } from '@/components/onboarding/birth-date-picker';
import { SegmentedChoice, Stepper } from '@/components/onboarding/craftsman-controls';
import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { FieldCard, TextFieldCard } from '@/components/onboarding/form-field';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { useOnboarding } from '@/components/onboarding/onboarding-provider';
import { OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { colors } from '@/constants/colors';
import {
  CRAFTSMAN_TOTAL_STEPS,
  MAX_EXPERIENCE_YEARS,
  STEP_NUMBER,
  STEP_ROUTES,
  validatePersonal,
  type PersonalField,
  type Qualification,
} from '@/lib/onboarding/craftsman-form';
import { formatBirthDate, fromIsoDate, toIsoDate } from '@/lib/onboarding/profile-form';

function yearsAgo(years: number, from = new Date()): Date {
  return new Date(from.getFullYear() - years, from.getMonth(), from.getDate(), 12);
}

const QUALIFICATIONS: { value: Qualification; label: string }[] = [
  { value: 'certificate', label: 'لدي شهادة' },
  { value: 'experience_only', label: 'خبرة فقط' },
];

/** Step 2: personal information. Craftsmen must be 18 or older (checked again by the server). */
export default function CraftsmanInfoScreen() {
  const { user } = useUser();
  const { draft, hydrated, update, serverErrors, setServerErrors } = useCraftsmanDraft();
  const p = draft.personal;
  const [touched, setTouched] = useState<Partial<Record<PersonalField, boolean>>>({});
  const [pickerOpen, setPickerOpen] = useState(false);

  const { state, switchMode } = useOnboarding();
  const client = state?.profile;
  // A client becoming a craftsman can go back to client mode from here.
  const fromClient = state?.modes.includes('client') ?? false;

  // First visit: start from the client profile (becoming a craftsman) or the Clerk name.
  useEffect(() => {
    if (!hydrated || p.firstName || p.lastName) return;
    if (fromClient && client) {
      update('personal', { firstName: client.firstName, lastName: client.lastName, birthDate: client.birthDate });
    } else if (user?.firstName || user?.lastName) {
      update('personal', { firstName: user.firstName ?? '', lastName: user.lastName ?? '' });
    }
    // Only once the draft is loaded; later edits are the user's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, user, fromClient]);

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else if (fromClient) {
      switchMode('client').catch((err: unknown) =>
        Sentry.captureException(err, { tags: { area: 'onboarding', action: 'cancel_become_craftsman' } }),
      );
    }
    else router.replace('/onboarding/role');
  };

  const today = new Date();
  const errors = validatePersonal(p, today);
  const isValid = Object.keys(errors).length === 0;
  const visible = (field: PersonalField) => serverErrors[field] ?? (touched[field] ? errors[field] : undefined);
  const touch = (field: PersonalField) => setTouched((t) => ({ ...t, [field]: true }));

  const set = <K extends PersonalField>(field: K, value: (typeof p)[K]) => {
    update('personal', { [field]: value } as Partial<typeof p>);
    if (serverErrors[field]) {
      const { [field]: _removed, ...rest } = serverErrors;
      setServerErrors(rest);
    }
  };

  const handleContinue = () => {
    if (!isValid) {
      setTouched({ firstName: true, lastName: true, birthDate: true, birthPlace: true, experienceYears: true, qualification: true });
      return;
    }
    router.push(STEP_ROUTES.crafts);
  };

  return (
    <OnboardingScreen
      step={STEP_NUMBER.info}
      totalSteps={CRAFTSMAN_TOTAL_STEPS}
      onBack={goBack}
      footer={<OnboardingButton label="متابعة" onPress={handleContinue} disabled={!hydrated || !isValid} />}>
      <ScreenHeading title="عرّفنا بنفسك" subtitle="هذه المعلومات تساعد العملاء على التعرف عليك" />

      <View className="gap-3">
        <TextFieldCard
          label="الاسم"
          icon={{ ios: 'person', material: 'person' }}
          value={p.firstName}
          onChangeText={(v) => set('firstName', v)}
          onBlur={() => touch('firstName')}
          placeholder="كريم"
          autoComplete="given-name"
          textContentType="givenName"
          maxLength={50}
          error={visible('firstName')}
        />
        <TextFieldCard
          label="اللقب"
          icon={{ ios: 'person', material: 'person' }}
          value={p.lastName}
          onChangeText={(v) => set('lastName', v)}
          onBlur={() => touch('lastName')}
          placeholder="بن علي"
          autoComplete="family-name"
          textContentType="familyName"
          maxLength={50}
          error={visible('lastName')}
        />
        <FieldCard
          label="تاريخ الميلاد"
          icon={{ ios: 'calendar', material: 'calendar_month' }}
          error={visible('birthDate')}
          focused={pickerOpen}
          onPress={() => setPickerOpen(true)}
          accessibilityLabel={`تاريخ الميلاد، ${p.birthDate ? formatBirthDate(p.birthDate) : 'غير محدد'}`}
          accessibilityHint="يفتح منتقي التاريخ">
          <Text
            className="text-right font-tajawal-bold text-[16px]"
            style={{ color: p.birthDate ? colors.ob.text : colors.ob.muted, writingDirection: 'ltr' }}>
            {p.birthDate ? formatBirthDate(p.birthDate) : 'يوم/شهر/سنة'}
          </Text>
        </FieldCard>
        <TextFieldCard
          label="مكان الميلاد"
          icon={{ ios: 'mappin.and.ellipse', material: 'location_on' }}
          value={p.birthPlace}
          onChangeText={(v) => set('birthPlace', v)}
          onBlur={() => touch('birthPlace')}
          placeholder="بومرداس"
          maxLength={60}
          error={visible('birthPlace')}
        />
        <Stepper
          label="سنوات الخبرة"
          value={p.experienceYears}
          min={0}
          max={MAX_EXPERIENCE_YEARS}
          onChange={(v) => set('experienceYears', v)}
          error={visible('experienceYears')}
        />
        <SegmentedChoice
          label="المؤهل"
          options={QUALIFICATIONS}
          value={p.qualification}
          onChange={(v) => set('qualification', v)}
          error={visible('qualification')}
        />
      </View>

      <BirthDatePicker
        visible={pickerOpen}
        initialDate={p.birthDate ? fromIsoDate(p.birthDate) : yearsAgo(25, today)}
        minimumDate={yearsAgo(120, today)}
        maximumDate={today}
        onConfirm={(date) => {
          setPickerOpen(false);
          set('birthDate', toIsoDate(date));
          // Show the age result straight away.
          touch('birthDate');
        }}
        onCancel={() => setPickerOpen(false)}
      />
    </OnboardingScreen>
  );
}
