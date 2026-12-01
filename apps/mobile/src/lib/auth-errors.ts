import { isClerkAPIResponseError } from '@clerk/expo';
import * as Sentry from '@sentry/react-native';

const GENERIC = 'حدث خطأ غير متوقع. حاول مرة أخرى.';

/**
 * Password rules — must match Clerk's instance settings (auth_password: min_length 8,
 * require_lowercase, require_uppercase, require_numbers). Checked in the app first so people
 * see which rule is missing before the request goes to Clerk.
 */
export const PASSWORD_MIN = 8;
export const PASSWORD_HINT = 'كلمة المرور (8 أحرف على الأقل، حروف كبيرة وصغيرة ورقم)';
export const PASSWORD_RULES = 'يجب أن تحتوي كلمة المرور على 8 أحرف على الأقل، وحرف كبير وحرف صغير ورقم.';

/** The first unmet password rule as an Arabic message, or null when the password is acceptable. */
export function passwordProblem(password: string): string | null {
  if ([...password].length < PASSWORD_MIN) return 'كلمة المرور قصيرة جداً (8 أحرف على الأقل).';
  if (!/[a-z]/.test(password)) return 'أضف حرفاً صغيراً واحداً على الأقل (a-z).';
  if (!/[A-Z]/.test(password)) return 'أضف حرفاً كبيراً واحداً على الأقل (A-Z).';
  if (!/[0-9]/.test(password)) return 'أضف رقماً واحداً على الأقل (0-9).';
  return null;
}

/** Arabic copy for the Clerk error codes users can actually hit on these screens. */
const MESSAGES: Record<string, string> = {
  form_identifier_not_found: 'لا يوجد حساب بهذا البريد الإلكتروني أو رقم الهاتف.',
  form_password_incorrect: 'كلمة المرور غير صحيحة.',
  form_password_pwned: 'كلمة المرور هذه ظهرت في تسريب بيانات. اختر كلمة مرور أخرى.',
  form_password_length_too_short: 'كلمة المرور قصيرة جداً (8 أحرف على الأقل).',
  form_password_not_strong_enough: PASSWORD_RULES,
  form_password_validation_failed: PASSWORD_RULES,
  form_identifier_exists: 'هذا الحساب مسجل مسبقاً. سجّل الدخول بدلاً من ذلك.',
  form_param_format_invalid: 'الصيغة غير صحيحة.',
  form_param_missing: 'هذا الحقل مطلوب.',
  form_code_incorrect: 'الرمز غير صحيح.',
  verification_expired: 'انتهت صلاحية الرمز. اطلب رمزاً جديداً.',
  verification_failed: 'فشل التحقق. اطلب رمزاً جديداً.',
  too_many_requests: 'محاولات كثيرة. انتظر قليلاً ثم حاول مجدداً.',
  session_exists: 'أنت مسجل الدخول بالفعل.',
  strategy_for_user_invalid: 'طريقة الدخول هذه غير متاحة لهذا الحساب.',
  external_account_not_found: 'لا يوجد حساب مرتبط بهذا الحساب الخارجي.',
};

export type AuthField =
  'identifier' | 'password' | 'emailAddress' | 'phoneNumber' | 'code' | 'form';
export type AuthError = { field: AuthField; message: string };

const PARAM_TO_FIELD: Record<string, AuthField> = {
  identifier: 'identifier',
  password: 'password',
  email_address: 'emailAddress',
  phone_number: 'phoneNumber',
  code: 'code',
};

function details(error: unknown): {
  code?: string;
  param?: string;
  message?: string;
} {
  if (isClerkAPIResponseError(error)) {
    const first = error.errors[0];
    return {
      code: first?.code,
      param: first?.meta?.paramName,
      message: first?.longMessage ?? first?.message,
    };
  }
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return { code: error.code };
  }
  return {};
}

/** The Clerk error code (e.g. `session_exists`), if the error carries one. */
export function clerkErrorCode(error: unknown): string | undefined {
  return details(error).code;
}

function fieldFor(code: string | undefined, param: string | undefined): AuthField {
  if (param && PARAM_TO_FIELD[param]) return PARAM_TO_FIELD[param];
  if (!code) return 'form';
  if (code.startsWith('form_identifier')) return 'identifier';
  if (code.startsWith('form_password')) return 'password';
  if (code.startsWith('form_code') || code.startsWith('verification_')) return 'code';
  return 'form';
}

/**
 * Maps a Clerk error to the field it belongs to and an Arabic message. Anything unexpected is
 * reported to Sentry with the screen as context — never identifiers, passwords or codes.
 */
export function toAuthError(error: unknown, screen: string): AuthError {
  const { code, param, message } = details(error);
  // A social provider that isn't enabled on the Clerk instance (e.g. Apple before it's turned on).
  if (param === 'strategy') {
    Sentry.captureException(error, {
      tags: { area: 'auth', screen, clerk_code: code ?? 'none' },
    });
    return { field: 'form', message: 'طريقة الدخول هذه غير متاحة حالياً.' };
  }
  // The phone's country isn't on the Clerk instance's SMS allowlist (Clerk Dashboard → SMS →
  // Settings). Clerk uses more than one code for this, e.g. `unsupported_country_code`.
  if (code?.includes('country')) {
    return {
      field: 'phoneNumber',
      message: 'التحقق برسالة نصية غير متاح حالياً لأرقام هذا البلد.',
    };
  }
  // Clerk bot protection (Cloudflare Turnstile) failed or timed out. Still reported: frequent
  // failures for real users would mean the challenge is misconfigured.
  if (code && /captcha|protect/.test(code)) {
    Sentry.captureException(error, { tags: { area: 'auth', screen, clerk_code: code } });
    return { field: 'form', message: 'تعذّر التأكد من أنك لست روبوتاً. أعد المحاولة.' };
  }
  const known = code ? MESSAGES[code] : undefined;
  if (!known) {
    Sentry.captureException(error, {
      tags: { area: 'auth', screen, clerk_code: code ?? 'none' },
    });
  }
  return { field: fieldFor(code, param), message: known ?? message ?? GENERIC };
}

/** Message for `field` if the error belongs to it. */
export function errorFor(error: AuthError | null, field: AuthField): string | undefined {
  return error?.field === field ? error.message : undefined;
}
