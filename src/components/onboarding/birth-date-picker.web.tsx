import { useState } from 'react';

import { colors } from '@/constants/colors';
import { fromIsoDate, toIsoDate } from '@/lib/onboarding/profile-form';

import { BirthDateSheet } from './birth-date-sheet';
import type { BirthDatePickerProps } from './birth-date-picker.types';

/**
 * Web: @expo/ui's picker renders nothing on web, so the sheet hosts the browser's native
 * date input instead, limited to dates up to today.
 */
export function BirthDatePicker(props: BirthDatePickerProps) {
  // Mounted only while open, so each opening starts from the current value.
  return props.visible ? <InputSheet {...props} /> : null;
}

function InputSheet({ initialDate, minimumDate, maximumDate, onConfirm, onCancel }: BirthDatePickerProps) {
  const [draft, setDraft] = useState(toIsoDate(initialDate));
  const min = toIsoDate(minimumDate);
  const max = toIsoDate(maximumDate);
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(draft) && draft >= min && draft <= max;

  return (
    <BirthDateSheet
      visible
      onConfirm={() => (valid ? onConfirm(fromIsoDate(draft)) : undefined)}
      onCancel={onCancel}>
      <input
        type="date"
        lang="ar-DZ"
        aria-label="تاريخ الميلاد"
        value={draft}
        min={min}
        max={max}
        onChange={(event) => setDraft(event.target.value)}
        style={{
          height: 56,
          margin: '12px 0 8px',
          padding: '0 14px',
          borderRadius: 14,
          border: `1px solid ${colors.ob.border}`,
          fontSize: 18,
          fontFamily: 'Tajawal_700Bold, system-ui, sans-serif',
          color: colors.ob.text,
          direction: 'ltr',
          accentColor: colors.ob.teal,
        }}
      />
    </BirthDateSheet>
  );
}
