import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';

import { colors } from '@/constants/colors';
import { fromHhmm, toHhmm } from '@/lib/onboarding/craftsman-form';

import { BirthDateSheet } from './birth-date-sheet';
import type { TimePickerProps } from './time-picker.types';

/** iOS: native SwiftUI time wheel (@expo/ui) in the onboarding bottom sheet, 24-hour clock. */
export function TimePicker(props: TimePickerProps) {
  // Mounted only while open, so each opening starts from the current value.
  return props.visible ? <WheelSheet {...props} /> : null;
}

function WheelSheet({ title, value, onConfirm, onCancel }: TimePickerProps) {
  const [draft, setDraft] = useState(() => fromHhmm(value));
  return (
    <BirthDateSheet visible title={title} onConfirm={() => onConfirm(toHhmm(draft))} onCancel={onCancel}>
      <DateTimePicker
        value={draft}
        mode="time"
        display="spinner"
        is24Hour
        locale="ar_DZ"
        themeVariant="light"
        accentColor={colors.ob.teal}
        onValueChange={(_, date) => setDraft(date)}
        style={{ height: 216 }}
      />
    </BirthDateSheet>
  );
}
