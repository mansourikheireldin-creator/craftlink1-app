/**
 * Client-side rules for the personal-information form. They mirror the server
 * (apps/api/src/lib/onboarding) for instant feedback; the server re-checks everything.
 */

export const MIN_CLIENT_AGE = 15;
export const ADULT_AGE = 18;

export type ProfileForm = {
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD, or null until picked. */
  birthDate: string | null;
  /** Digits typed after +213. */
  phone: string;
  showPhone: boolean;
};

export type ProfileField = 'firstName' | 'lastName' | 'birthDate' | 'phone';
export type ProfileErrors = Partial<Record<ProfileField, string>>;

export const EMPTY_FORM: ProfileForm = {
  firstName: '',
  lastName: '',
  birthDate: null,
  phone: '',
  showPhone: false,
};

export const MESSAGES = {
  required: 'هذا الحقل مطلوب',
  nameInvalid: 'استخدم الحروف فقط (50 حرفاً كحد أقصى)',
  tooYoung: 'يجب أن يكون عمرك 15 سنة على الأقل لإنشاء حساب',
  futureDate: 'لا يمكن أن يكون تاريخ الميلاد في المستقبل',
  dateInvalid: 'تاريخ الميلاد غير صحيح',
  phoneInvalid: 'رقم الهاتف غير صحيح، مثال: 555 12 34 56',
} as const;

export const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;

/** Local calendar date → YYYY-MM-DD (no UTC shift). */
export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** YYYY-MM-DD → local Date at noon (noon avoids DST edge cases in native pickers). */
export function fromIsoDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** YYYY-MM-DD → DD/MM/YYYY, as the design shows it. */
export function formatBirthDate(value: string): string {
  const [y, m, d] = value.split('-');
  return `${d}/${m}/${y}`;
}

/** Whole years, counting a birthday only once it has been reached this year. */
export function ageOn(birthIso: string, today: Date = new Date()): number {
  const [y, m, d] = birthIso.split('-').map(Number);
  let age = today.getFullYear() - y;
  const month = today.getMonth() + 1;
  if (month < m || (month === m && today.getDate() < d)) age -= 1;
  return age;
}

function cleanName(value: string) {
  return value.replace(/\s+/g, ' ').trim();
}

/** Strips +213 / 00213 / leading 0 and formatting, leaving the national number. */
export function nationalPhone(value: string): string {
  let digits = value.replace(/[^\d+]/g, '');
  if (digits.startsWith('+213')) digits = digits.slice(4);
  else if (digits.startsWith('00213')) digits = digits.slice(5);
  if (digits.startsWith('0')) digits = digits.slice(1);
  return digits.replace(/\D/g, '');
}

export function isValidPhone(value: string): boolean {
  const n = nationalPhone(value);
  return /^[5-7]\d{8}$/.test(n) || /^[2-4]\d{7}$/.test(n);
}

export function validateProfile(form: ProfileForm, today: Date = new Date()): ProfileErrors {
  const errors: ProfileErrors = {};

  for (const field of ['firstName', 'lastName'] as const) {
    const value = cleanName(form[field]);
    if (!value) errors[field] = MESSAGES.required;
    else if (value.length > 50 || !NAME_PATTERN.test(value)) errors[field] = MESSAGES.nameInvalid;
  }

  if (!form.birthDate) {
    errors.birthDate = MESSAGES.required;
  } else if (form.birthDate > toIsoDate(today)) {
    errors.birthDate = MESSAGES.futureDate;
  } else {
    const age = ageOn(form.birthDate, today);
    if (age > 120) errors.birthDate = MESSAGES.dateInvalid;
    else if (age < MIN_CLIENT_AGE) errors.birthDate = MESSAGES.tooYoung;
  }

  if (form.phone.trim() && !isValidPhone(form.phone)) errors.phone = MESSAGES.phoneInvalid;

  return errors;
}

/** Maps server field errors (apps/api validation codes) to the form's messages. */
export function serverErrorsToForm(fields: { field: string; code: string }[]): ProfileErrors {
  const errors: ProfileErrors = {};
  for (const { field, code } of fields) {
    if (field === 'firstName' || field === 'lastName') {
      errors[field] = code === 'required' ? MESSAGES.required : MESSAGES.nameInvalid;
    } else if (field === 'birthDate') {
      errors.birthDate =
        code === 'too_young'
          ? MESSAGES.tooYoung
          : code === 'future'
            ? MESSAGES.futureDate
            : code === 'required'
              ? MESSAGES.required
              : MESSAGES.dateInvalid;
    } else if (field === 'publicPhone') {
      errors.phone = MESSAGES.phoneInvalid;
    }
  }
  return errors;
}
