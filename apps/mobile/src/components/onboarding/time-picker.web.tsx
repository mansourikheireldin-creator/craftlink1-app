import { useState } from 'react';

import { colors } from '@/constants/colors';

import { BirthDateSheet } from './birth-date-sheet';
import type { TimePickerProps } from './time-picker.types';

/** Web: @expo/ui's picker renders nothing on web, so the sheet hosts the browser's time input. */
export function TimePicker(props: TimePickerProps) {
  return props.visible ? <InputSheet {...props} /> : null;
}

function InputSheet({ title, value, onConfirm, onCancel }: TimePickerProps) {
  const [draft, setDraft] = useState(value);
  const valid = /^\d{2}:\d{2}$/.test(draft);
  return (
    <BirthDateSheet
      visible
      title={title}
      onConfirm={() => (valid ? onConfirm(draft) : undefined)}
      onCancel={onCancel}>
      <input
        type="time"
        aria-label={title}
        value={draft}
        step={300}
        onChange={(event) => setDraft(event.target.value.slice(0, 5))}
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
