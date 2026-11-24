export type TimePickerProps = {
  visible: boolean;
  /** Sheet/dialog heading, e.g. "من" or "إلى". */
  title: string;
  /** HH:MM shown when the picker opens. */
  value: string;
  onConfirm: (hhmm: string) => void;
  onCancel: () => void;
};
