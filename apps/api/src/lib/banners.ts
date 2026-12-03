import { BANNER_LANGUAGES, type BannerLanguage } from "@/db/schema";
import { parseIsoDate, todayIn } from "./onboarding/age";

/** Pure helpers for banners (Phase 11): admin form checks, dates in Algeria, live status. */

export const BANNER_FOLDER = "/banners";
export const BANNER_MAX_BYTES = 3.5 * 1024 * 1024;
const BANNER_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const LINK_MAX = 500;

/** Algeria is UTC+1 all year (no daylight saving). */
const ALGIERS_OFFSET = "+01:00";

export type BannerFields = {
  linkUrl: string | null;
  language: BannerLanguage;
  startsAt: Date;
  endsAt: Date | null;
  sortOrder: number;
};

const text = (form: FormData, key: string) => {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
};

/** An https URL, or an in-app path such as "/search?craft=plumber" (never "//host"). */
export function isValidBannerLink(link: string): boolean {
  if (link.length > LINK_MAX) return false;
  if (link.startsWith("/")) return !link.startsWith("//") && !/\s/.test(link);
  try {
    return new URL(link).protocol === "https:";
  } catch {
    return false;
  }
}

/** Start of a calendar day in Algeria. */
export function algiersDayStart(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00${ALGIERS_OFFSET}`);
}

/** Last moment of a calendar day in Algeria (the end date is included). */
export function algiersDayEnd(isoDate: string): Date {
  return new Date(`${isoDate}T23:59:59.999${ALGIERS_OFFSET}`);
}

/** A moment as YYYY-MM-DD in Algeria, for <input type="date">. */
export function toAlgiersDate(moment: Date): string {
  const d = todayIn("Africa/Algiers", moment);
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
}

export function readBannerFields(form: FormData): { ok: true; value: BannerFields } | { ok: false; error: string } {
  const link = text(form, "linkUrl");
  if (link && !isValidBannerLink(link)) return { ok: false, error: "الرابط يجب أن يبدأ بـ https:// أو / لصفحة داخل التطبيق" };

  const language = text(form, "language") || "all";
  if (!(BANNER_LANGUAGES as readonly string[]).includes(language)) return { ok: false, error: "لغة غير معروفة" };

  const start = text(form, "startsAt");
  if (!parseIsoDate(start)) return { ok: false, error: "تاريخ البداية مطلوب" };
  const end = text(form, "endsAt");
  if (end && !parseIsoDate(end)) return { ok: false, error: "تاريخ النهاية غير صحيح" };
  if (end && end < start) return { ok: false, error: "تاريخ النهاية قبل تاريخ البداية" };

  const order = Number(text(form, "sortOrder") || "0");
  if (!Number.isInteger(order) || order < 0 || order > 999) return { ok: false, error: "الترتيب رقم بين 0 و999" };

  return {
    ok: true,
    value: {
      linkUrl: link || null,
      language: language as BannerLanguage,
      startsAt: algiersDayStart(start),
      endsAt: end ? algiersDayEnd(end) : null,
      sortOrder: order,
    },
  };
}

/** Why an uploaded file can't be a banner, or null when it's fine. */
export function bannerFileProblem(file: unknown): string | null {
  if (!(file instanceof File) || file.size === 0) return "اختر صورة";
  if (!BANNER_TYPES.has(file.type)) return "الصورة يجب أن تكون JPG أو PNG أو WebP";
  if (file.size > BANNER_MAX_BYTES) return "حجم الصورة أكبر من 3.5 ميغابايت";
  return null;
}

export type BannerStatus = "hidden" | "scheduled" | "live" | "ended";

export function bannerStatus(b: { active: boolean; startsAt: Date; endsAt: Date | null }, now = new Date()): BannerStatus {
  if (!b.active) return "hidden";
  if (b.startsAt > now) return "scheduled";
  if (b.endsAt && b.endsAt <= now) return "ended";
  return "live";
}

/** Languages a banner request matches: its own and "all". Unknown languages fall back to Arabic. */
export function bannerLanguagesFor(lang: string | null): BannerLanguage[] {
  const own = (["ar", "fr", "en"] as const).find((l) => l === lang) ?? "ar";
  return ["all", own];
}
