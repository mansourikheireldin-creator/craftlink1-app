import { isCraftIconKey, type CraftIconKey } from "./craft-icons";

/** Pure helpers for the admin crafts page (Phase 11). No database access, so they're unit-tested. */

export const OTHER_SLUG = "other";
const NAME_MAX = 60;

export type CraftFields = {
  nameAr: string;
  nameFr: string;
  nameEn: string;
  sortOrder: number;
  icon: CraftIconKey | null;
};

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

/** Reads and checks the craft fields of an admin form; returns an Arabic error message instead when invalid. */
export function readCraftFields(form: FormData): { ok: true; value: CraftFields } | { ok: false; error: string } {
  const nameAr = text(form, "nameAr");
  const nameFr = text(form, "nameFr");
  const nameEn = text(form, "nameEn");
  if (!nameAr || !nameFr || !nameEn) return { ok: false, error: "الأسماء الثلاثة مطلوبة" };
  if ([nameAr, nameFr, nameEn].some((n) => n.length > NAME_MAX)) return { ok: false, error: "الاسم طويل جدًا" };

  const order = Number(text(form, "sortOrder") || "0");
  if (!Number.isInteger(order) || order < 0 || order > 999) return { ok: false, error: "الترتيب رقم بين 0 و999" };

  const icon = text(form, "icon");
  if (icon && !isCraftIconKey(icon)) return { ok: false, error: "أيقونة غير معروفة" };
  return { ok: true, value: { nameAr, nameFr, nameEn, sortOrder: order, icon: icon ? (icon as CraftIconKey) : null } };
}

/** A stable slug from the English name ("Pool cleaning" -> "pool_cleaning"), unique among `taken`. */
export function slugFor(nameEn: string, taken: ReadonlySet<string>): string {
  const base =
    nameEn
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 40) || "craft";
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}_${n}`)) return `${base}_${n}`;
}

/** How a typed "Other" craft name is grouped: case, spacing and Arabic letter variants ignored. */
export function normalizeOtherName(name: string): string {
  return name
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

export type OtherRow = { profileId: string; isPrimary: boolean; hasTarget: boolean };

/**
 * Plans moving craftsmen from "Other" (with one typed name) to a real craft. A craftsman who already
 * has the target craft just loses the "Other" row; if "Other" was their primary craft, the target
 * becomes primary instead.
 */
export function planOtherConversion(rows: OtherRow[]) {
  return {
    /** "Other" row becomes the target craft. */
    move: rows.filter((r) => !r.hasTarget).map((r) => r.profileId),
    /** "Other" row is deleted (the craftsman already has the target craft). */
    drop: rows.filter((r) => r.hasTarget).map((r) => r.profileId),
    /** After the drop, the existing target row becomes primary. */
    promote: rows.filter((r) => r.hasTarget && r.isPrimary).map((r) => r.profileId),
  };
}
