/** Algeria — CraftLink is a local platform for Boumerdès. */
const DEFAULT_COUNTRY_CODE = '213';

/**
 * True when the input looks like a phone number rather than an email address.
 * Allows common formatting — spaces, dashes and parentheses, e.g. `+213 (555) 12-34-56`;
 * `toE164` strips it.
 */
export function looksLikePhone(value: string): boolean {
  return /^[+\d(][\d\s()-]*$/.test(value.trim());
}

/**
 * Normalizes a phone number to E.164, which Clerk requires.
 * Accepts international (+213…, 00213…) and local Algerian (0555…) formats.
 */
export function toE164(value: string): string {
  const digits = value.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return digits;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  if (digits.startsWith('0')) return `+${DEFAULT_COUNTRY_CODE}${digits.slice(1)}`;
  return `+${digits}`;
}
