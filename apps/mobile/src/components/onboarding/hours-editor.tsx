import { useState } from 'react';
import { Text, View } from 'react-native';

import { ToggleRow } from '@/components/onboarding/controls';
import { DayChip, SectionLabel, TimeField } from '@/components/onboarding/craftsman-controls';
import { TimePicker } from '@/components/onboarding/time-picker';
import {
  isValidRange,
  rangeFor,
  validateHours,
  WEEK_ORDER,
  WEEKDAY_LABELS,
  type CraftsmanDraft,
  type TimeRange,
} from '@/lib/onboarding/craftsman-form';

type Hours = CraftsmanDraft['hours'];
type PickerTarget = { day: number | 'common'; edge: keyof TimeRange };

/**
 * Working days (Saturday first) and their hours, per day or the same every day. Used by
 * onboarding step 5 and by the craftsman's "communes and hours" editor.
 */
export function HoursEditor({ value: h, onChange }: { value: Hours; onChange: (patch: Partial<Hours>) => void }) {
  const [picker, setPicker] = useState<PickerTarget | null>(null);

  const errors = validateHours(h);
  const orderedDays = WEEK_ORDER.filter((d) => h.days.includes(d));

  const toggleDay = (day: number) => {
    if (h.days.includes(day)) {
      // A day off keeps no hours.
      const { [String(day)]: _removed, ...perDay } = h.perDay;
      onChange({ days: h.days.filter((d) => d !== day), perDay });
    } else {
      onChange({ days: [...h.days, day] });
    }
  };

  const setSameHours = (same: boolean) => {
    if (same) {
      // Back to one range: start from the first working day's hours.
      const first = orderedDays[0];
      onChange({ sameHours: true, common: first !== undefined ? rangeFor(h, first) : h.common, perDay: {} });
    } else {
      onChange({ sameHours: false, perDay: Object.fromEntries(h.days.map((d) => [String(d), h.common])) });
    }
  };

  const pickerValue = picker ? (picker.day === 'common' ? h.common : rangeFor(h, picker.day))[picker.edge] : '08:00';

  const applyTime = (hhmm: string) => {
    if (!picker) return;
    if (picker.day === 'common') {
      onChange({ common: { ...h.common, [picker.edge]: hhmm } });
    } else {
      const key = String(picker.day);
      onChange({ perDay: { ...h.perDay, [key]: { ...rangeFor(h, picker.day), [picker.edge]: hhmm } } });
    }
    setPicker(null);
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
    <>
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

      <TimePicker
        visible={picker !== null}
        title={picker?.edge === 'end' ? 'وقت النهاية' : 'وقت البداية'}
        value={pickerValue}
        onConfirm={applyTime}
        onCancel={() => setPicker(null)}
      />
    </>
  );
}
