import * as Sentry from '@sentry/react-native';

import { clerkErrorCode, errorFor, passwordProblem, toAuthError } from '@/lib/auth-errors';

describe('passwordProblem (matches Clerk: 8+ chars, lower, upper, number)', () => {
  it('accepts a password that meets every rule', () => {
    expect(passwordProblem('Craft2026')).toBeNull();
    expect(passwordProblem('aB3defgh')).toBeNull();
  });

  it('names the first missing rule', () => {
    expect(passwordProblem('aB3def')).toMatch(/8/); // too short
    expect(passwordProblem('ABCDEFG1')).toMatch(/صغير/); // no lower-case
    expect(passwordProblem('abcdefg1')).toMatch(/كبير/); // no upper-case
    expect(passwordProblem('Abcdefgh')).toMatch(/رقم/); // no number
  });
});

/** The shape Clerk's API errors have (isClerkAPIResponseError checks `clerkError`). */
const clerkError = (code: string, paramName?: string, longMessage?: string) => ({
  clerkError: true,
  errors: [{ code, message: code, longMessage, meta: paramName ? { paramName } : {} }],
});

describe('sign-up errors', () => {
  it('tells the user the account already exists, on the identifier field', () => {
    expect(toAuthError(clerkError('form_identifier_exists', 'email_address'), 'sign-up')).toEqual({
      field: 'emailAddress',
      message: 'هذا الحساب مسجل مسبقاً. سجّل الدخول بدلاً من ذلك.',
    });
    expect(Sentry.captureException).not.toHaveBeenCalled();
  });

  it('puts password problems on the password field', () => {
    expect(toAuthError(clerkError('form_password_pwned'), 'sign-up').field).toBe('password');
    expect(toAuthError(clerkError('form_password_length_too_short'), 'sign-up').message).toMatch(/8/);
  });

  it('explains when SMS is not available for the phone country', () => {
    expect(toAuthError(clerkError('unsupported_country_code'), 'sign-up')).toMatchObject({ field: 'phoneNumber' });
  });

  it('handles a failed bot check and reports it', () => {
    expect(toAuthError(clerkError('captcha_invalid'), 'sign-up').field).toBe('form');
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it('puts a wrong or expired verification code on the code field', () => {
    expect(toAuthError(clerkError('form_code_incorrect'), 'verify').field).toBe('code');
    expect(toAuthError(clerkError('verification_expired'), 'verify').field).toBe('code');
  });

  it('reports unknown codes to Sentry with the screen only, and shows Clerk’s message', () => {
    const error = clerkError('brand_new_code', undefined, 'Something specific happened.');
    expect(toAuthError(error, 'sign-up')).toEqual({ field: 'form', message: 'Something specific happened.' });
    expect(Sentry.captureException).toHaveBeenCalledWith(error, {
      tags: { area: 'auth', screen: 'sign-up', clerk_code: 'brand_new_code' },
    });
  });

  it('falls back to a generic Arabic message for non-Clerk errors', () => {
    expect(toAuthError(new Error('boom'), 'sign-up')).toEqual({
      field: 'form',
      message: 'حدث خطأ غير متوقع. حاول مرة أخرى.',
    });
  });
});

describe('helpers', () => {
  it('reads the Clerk error code', () => {
    expect(clerkErrorCode(clerkError('session_exists'))).toBe('session_exists');
    expect(clerkErrorCode(null)).toBeUndefined();
  });

  it('shows an error only on the field it belongs to', () => {
    const error = { field: 'password' as const, message: 'x' };
    expect(errorFor(error, 'password')).toBe('x');
    expect(errorFor(error, 'identifier')).toBeUndefined();
  });
});
