import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { ToggleRow } from '@/components/onboarding/controls';
import { DayChip, SectionLabel, TimeField } from '@/components/onboarding/craftsman-controls';
import { useCraftsmanDraft } from '@/components/onboarding/craftsman-draft';
import { OnboardingButton } from '@/components/onboarding/onboarding-button';
import { ErrorBanner, OnboardingScreen, ScreenHeading } from '@/components/onboarding/onboarding-screen';
import { TimePicker } from '@/components/onboarding/time-picker';
import { colors } from '@/constants/colors';
import {
  CRAFTSMAN_TOTAL_STEPS,
  isValidRange,
  rangeFor,
  STEP_NUMBER,
  STEP_ROUTES,
  validateHours,
  WEEK_ORDER,
  WEEKDAY_LABELS,
  type TimeRange,
} from '@/lib/onboarding/craftsman-form';

type PickerTarget = { day: number | 'common'; edge: keyof TimeRange };

/**
 * Step 5: working days (Saturday first), hours per day or the same hours every day, and the
 * "متاح الآن" switch, which is saved separately from the weekly hours.
 */
export default function CraftsmanHoursScreen() {
  const { draft, hydrated, update, serverErrors, setServerErrors } = useCraftsmanDraft();
  const h = draft.hours;
  const [picker, setPicker] = useState<PickerTarget | null>(null);

  const errors = validateHours(h);
  const isValid = Object.keys(errors).length === 0;
  const orderedDays = WEEK_ORDER.filter((d) => h.days.includes(d));

  const clearServer = () => {
    if (serverErrors.workingHours || serverErrors.availableNow) {
      const { workingHours: _a, availableNow: _b, ...rest } = serverErrors;
      setServerErrors(rest);
    }
  };

  const toggleDay = (day: number) => {
    if (h.days.includes(day)) {
      // A day off keeps no hours.
      const { [String(day)]: _removed, ...perDay } = h.perDay;
      update('hours', { days: h.days.filter((d) => d !== day), perDay });
    } else {
      update('hours', { days: [...h.days, day] });
    }
    clearServer();
  };

  const setSameHours = (same: boolean) => {
    if (same) {
      // Back to one range: start from the first working day's hours.
      const first = orderedDays[0];
      update('hours', { sameHours: true, common: first !== undefined ? rangeFor(h, first) : h.common, perDay: {} });
    } else {
      const perDay = Object.fromEntries(h.days.map((d) => [String(d), h.common]));
      update('hours', { sameHours: false, perDay });
    }
    clearServer();
  };

  const pickerValue = picker
    ? (picker.day === 'common' ? h.common : rangeFor(h, picker.day))[picker.edge]
    : '08:00';

  const applyTime = (hhmm: string) => {
    if (!picker) return;
    if (picker.day === 'common') {
      update('hours', { common: { ...h.common, [picker.edge]: hhmm } });
    } else {
      const key = String(picker.day);
      update('hours', { perDay: { ...h.perDay, [key]: { ...rangeFor(h, picker.day), [picker.edge]: hhmm } } });
    }
    setPicker(null);
    clearServer();
  };

  const rangeRow = (day: number | 'common', range: TimeRange, dayLabel?: string) => {
    const invalid = !isValidRange(range);
    const prefix = dayLabel ? `${dayLabel}، ` : '';
    return (
      <View key={String(day)} className="gap-1.5">
        {dayLabel ? <Text className="px-1 text-right font-tajawal-bold text-[14px] text-ob-text">{dayLabel}</Text> : null}
        <View className="flex-row-reverse gap-3">
          <TimeField
            label="من"
            value={range.start}
            invalid={invalid}
            accessibilityLabel={`${prefix}من ${range.start}`}
            onPress={() => setPicker({ day, edge: 'start' })}
          />
          <TimeField
            label="إلى"
            value={range.end}
            invalid={invalid}
            accessibilityLabel={`${prefix}إلى ${range.end}`}
            onPress={() => setPicker({ day, edge: 'end' })}
          />
        </View>
      </View>
    );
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

      <SectionLabel>أيام العمل</SectionLabel>
      <View accessibilityLabel="أيام العمل" className="flex-row-reverse justify-between">
        {WEEK_ORDER.map((d) => (
          <DayChip
            key={d}
            short={WEEKDAY_LABELS[d].short}
            full={WEEKDAY_LABELS[d].full}
            selected={h.days.includes(d)}
            onPress={() => toggleDay(d)}
          />
        ))}
      </View>
      {errors.days ? (
        <Text accessibilityRole="alert" className="mt-2 px-1 text-right font-tajawal-medium text-[13px] text-ob-danger">
          {errors.days}
        </Text>
      ) : null}

      {orderedDays.length > 0 ? (
        <>
          <SectionLabel>ساعات العمل</SectionLabel>
          <View className="gap-3">
            {h.sameHours
              ? rangeRow('common', h.common)
              : orderedDays.map((d) => rangeRow(d, rangeFor(h, d), WEEKDAY_LABELS[d].full))}
          </View>
          {errors.ranges ? (
            <Text accessibilityRole="alert" className="mt-2 px-1 text-right font-tajawal-medium text-[13px] text-ob-danger">
              {errors.ranges}
            </Text>
          ) : null}
          <View className="mt-3">
            <ToggleRow label="نفس الأوقات كل يوم" value={h.sameHours} onValueChange={setSameHours} />
          </View>
        </>
      ) : null}

      <View
        className="mt-5 rounded-[16px] border px-4 py-2"
        style={{
          borderColor: h.availableNow ? colors.ob.teal : colors.ob.border,
          backgroundColor: h.availableNow ? colors.ob.tealSoft : colors.ob.card,
        }}>
        <ToggleRow
          label="متاح الآن"
          value={h.availableNow}
          onValueChange={(v) => {
            update('hours', { availableNow: v });
            clearServer();
          }}
        />
        <Text className="pb-2 text-right font-tajawal text-[13px] leading-[20px] text-ob-muted">
          يظهر للعملاء أنك تستقبل الطلبات الآن، بغض النظر عن ساعات العمل
        </Text>
      </View>

      <TimePicker
        visible={picker !== null}
        title={picker?.edge === 'end' ? 'وقت النهاية' : 'وقت البداية'}
        value={pickerValue}
        onConfirm={applyTime}
        onCancel={() => setPicker(null)}
      />
    </OnboardingScreen>
  );
}
