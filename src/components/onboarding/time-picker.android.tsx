import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { colors } from '@/constants/colors';
import { fromHhmm, toHhmm } from '@/lib/onboarding/craftsman-form';

import { PICKER_CANCEL, PICKER_CONFIRM } from './birth-date-picker.types';
import type { TimePickerProps } from './time-picker.types';

/** Android: the native Material 3 time picker dialog (@expo/ui), 24-hour clock. */
export function TimePicker({ visible, value, onConfirm, onCancel }: TimePickerProps) {
  if (!visible) return null;
  return (
    <DateTimePicker
      value={fromHhmm(value)}
      mode="time"
      presentation="dialog"
      is24Hour
      accentColor={colors.ob.teal}
      positiveButton={{ label: PICKER_CONFIRM }}
      negativeButton={{ label: PICKER_CANCEL }}
      onValueChange={(_, date) => onConfirm(toHhmm(date))}
      onDismiss={onCancel}
    />
  );
}
