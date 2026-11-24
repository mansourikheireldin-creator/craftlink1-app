export type BirthDatePickerProps = {
  visible: boolean;
  /** Date shown when the picker opens. */
  initialDate: Date;
  minimumDate: Date;
  /** Today: future dates can't be picked. */
  maximumDate: Date;
  onConfirm: (date: Date) => void;
  onCancel: () => void;
};

export const PICKER_TITLE = 'تاريخ الميلاد';
export const PICKER_CONFIRM = 'تم';
export const PICKER_CANCEL = 'إلغاء';
