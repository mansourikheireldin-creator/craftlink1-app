import { ageOn, compareDates, MIN_CLIENT_AGE, parseIsoDate, todayIn } from "./age";

export type ClientProfileInput = {
  firstName: string;
  lastName: string;
  birthDate: string;
  publicPhone: string | null;
  showPublicPhone: boolean;
};

export type FieldError = { field: keyof ClientProfileInput | "body"; code: string };

export type ValidationResult =
  | { ok: true; value: ClientProfileInput; age: number }
  | { ok: false; errors: FieldError[] };

export const NAME_MAX = 50;
/** Letters from any script (Arabic, Latin…), combining marks, and inner spaces, hyphens or apostrophes. */
export const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’-][\p{L}\p{M}]+)*$/u;
export const OLDEST_PLAUSIBLE_AGE = 120;

/** Trims, removes control/format characters, and collapses runs of whitespace. */
export function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Cf}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Normalizes an Algerian number to E.164 (+213…). Accepts +213…, 00213…, 0… or the national
 * number alone, with spaces or dashes. Mobile numbers are 9 digits starting 5/6/7; landlines are
 * 8 digits starting 2/3/4.
 */
export function normalizeAlgerianPhone(value: string): string | null {
  let digits = value.replace(/[\s().-]/g, "");
  if (digits.startsWith("+213")) digits = digits.slice(4);
  else if (digits.startsWith("00213")) digits = digits.slice(5);
  else if (digits.startsWith("213") && digits.length >= 11) digits = digits.slice(3);
  if (digits.startsWith("0")) digits = digits.slice(1);
  if (!/^\d+$/.test(digits)) return null;
  if (/^[5-7]\d{8}$/.test(digits) || /^[2-4]\d{7}$/.test(digits)) return `+213${digits}`;
  return null;
}

/**
 * Profile edit after onboarding (Phase 5): names and phone, same rules as onboarding. The birth
 * date can't change here (it decides the age checks), so the saved one is validated with them.
 */
export function validateClientProfileEdit(
  body: unknown,
  savedBirthDate: string,
  now: Date = new Date(),
): ValidationResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", code: "invalid_body" }] };
  }
  return validateClientProfile({ ...(body as Record<string, unknown>), birthDate: savedBirthDate }, now);
}

export function validateClientProfile(body: unknown, now: Date = new Date()): ValidationResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, errors: [{ field: "body", code: "invalid_body" }] };
  }
  const input = body as Record<string, unknown>;
  const errors: FieldError[] = [];

  const firstName = cleanName(input.firstName);
  if (!firstName) errors.push({ field: "firstName", code: "required" });
  else if (firstName.length > NAME_MAX || !NAME_PATTERN.test(firstName))
    errors.push({ field: "firstName", code: "invalid" });

  const lastName = cleanName(input.lastName);
  if (!lastName) errors.push({ field: "lastName", code: "required" });
  else if (lastName.length > NAME_MAX || !NAME_PATTERN.test(lastName))
    errors.push({ field: "lastName", code: "invalid" });

  let age = -1;
  const birthDate = typeof input.birthDate === "string" ? input.birthDate : "";
  const birth = parseIsoDate(birthDate);
  if (!birth) {
    errors.push({ field: "birthDate", code: birthDate ? "invalid" : "required" });
  } else {
    const today = todayIn(undefined, now);
    age = ageOn(birth, today);
    if (compareDates(birth, today) > 0) errors.push({ field: "birthDate", code: "future" });
    else if (age > OLDEST_PLAUSIBLE_AGE) errors.push({ field: "birthDate", code: "invalid" });
    else if (age < MIN_CLIENT_AGE) errors.push({ field: "birthDate", code: "too_young" });
  }

  let publicPhone: string | null = null;
  const rawPhone = input.publicPhone;
  if (rawPhone !== undefined && rawPhone !== null && rawPhone !== "") {
    if (typeof rawPhone !== "string" || rawPhone.length > 32) {
      errors.push({ field: "publicPhone", code: "invalid" });
    } else {
      publicPhone = normalizeAlgerianPhone(rawPhone);
      if (!publicPhone) errors.push({ field: "publicPhone", code: "invalid" });
    }
  }

  if (input.showPublicPhone !== undefined && typeof input.showPublicPhone !== "boolean") {
    errors.push({ field: "showPublicPhone", code: "invalid" });
  }
  // Visibility is opt-in and meaningless without a number.
  const showPublicPhone = input.showPublicPhone === true && publicPhone !== null;

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    age,
    value: { firstName: firstName!, lastName: lastName!, birthDate, publicPhone, showPublicPhone },
  };
}
