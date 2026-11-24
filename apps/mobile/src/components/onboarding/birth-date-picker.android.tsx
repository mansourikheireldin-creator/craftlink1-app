import { DateTimePicker } from '@expo/ui/community/datetime-picker';

import { colors } from '@/constants/colors';

import { PICKER_CANCEL, PICKER_CONFIRM, type BirthDatePickerProps } from './birth-date-picker.types';

/**
 * Android: the native Material 3 date picker dialog (@expo/ui, Jetpack Compose). Material has
 * no wheel picker, so the system dialog stands in for the iOS sheet. It follows the device
 * locale; future dates are not selectable.
 */
export function BirthDatePicker({
  visible,
  initialDate,
  minimumDate,
  maximumDate,
  onConfirm,
  onCancel,
}: BirthDatePickerProps) {
  if (!visible) return null;
  return (
    <DateTimePicker
      value={initialDate}
      mode="date"
      presentation="dialog"
      accentColor={colors.ob.teal}
      minimumDate={minimumDate}
      maximumDate={maximumDate}
      positiveButton={{ label: PICKER_CONFIRM }}
      negativeButton={{ label: PICKER_CANCEL }}
      onValueChange={(_, date) => onConfirm(date)}
      onDismiss={onCancel}
    />
  );
}
