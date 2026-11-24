import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';

import { colors } from '@/constants/colors';

import { BirthDateSheet } from './birth-date-sheet';
import type { BirthDatePickerProps } from './birth-date-picker.types';

/**
 * iOS: native SwiftUI wheel date picker (@expo/ui) in a bottom sheet. Arabic (Algeria) locale
 * with Latin digits; future dates are not selectable.
 */
export function BirthDatePicker(props: BirthDatePickerProps) {
  // Mounted only while open, so each opening starts from the current value.
  return props.visible ? <WheelSheet {...props} /> : null;
}

function WheelSheet({ initialDate, minimumDate, maximumDate, onConfirm, onCancel }: BirthDatePickerProps) {
  const [draft, setDraft] = useState(initialDate);
  return (
    <BirthDateSheet visible onConfirm={() => onConfirm(draft)} onCancel={onCancel}>
      <DateTimePicker
        value={draft}
        mode="date"
        display="spinner"
        locale="ar_DZ"
        themeVariant="light"
        accentColor={colors.ob.teal}
        minimumDate={minimumDate}
        maximumDate={maximumDate}
        onValueChange={(_, date) => setDraft(date)}
        style={{ height: 216 }}
      />
    </BirthDateSheet>
  );
}
