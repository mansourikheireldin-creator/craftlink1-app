import { QUALIFICATIONS, type Qualification } from "@/db/schema";
import { ageOn, compareDates, MIN_CRAFTSMAN_AGE, parseIsoDate, todayIn } from "./age";
import { cleanName, NAME_MAX, NAME_PATTERN, OLDEST_PLAUSIBLE_AGE } from "./validation";

/** The complete craftsman onboarding, submitted once at the end of the flow. */
export type CraftsmanProfileInput = {
  firstName: string;
  lastName: string;
  /** YYYY-MM-DD */
  birthDate: string;
  birthPlace: string;
  experienceYears: number;
  qualification: Qualification;
  primaryCraft: string;
  /** Additional craft slugs, never including the primary one. */
  specialties: string[];
  /** Required exactly when "other" is the primary craft or a specialty. */
  otherCraftName: string | null;
  mainCommune: string;
  /** Always contains mainCommune (added when missing). */
  servedCommunes: string[];
  /** One entry per working day; weekday as Date#getDay (0 = Sunday). Times are HH:MM. */
  workingHours: { weekday: number; start: string; end: string }[];
  availableNow: boolean;
  bio: string | null;
  /** Already uploaded to ImageKit by the app; the route confirms ownership with ImageKit. */
  photo: ImageRef | null;
  /** At most MAX_PORTFOLIO, in display order, no repeats. */
  portfolio: ImageRef[];
};

export type ImageRef = { fileId: string; filePath: string };

export type CraftsmanField = keyof CraftsmanProfileInput | "body";
export type CraftsmanFieldError = { field: CraftsmanField; code: string };

export type CraftsmanValidationResult =
  | { ok: true; value: CraftsmanProfileInput }
  | { ok: false; errors: CraftsmanFieldError[] };

/** Slugs that exist in the reference tables, loaded by the caller. */
export type Catalog = { crafts: ReadonlySet<string>; communes: ReadonlySet<string> };

export const OTHER_CRAFT = "other";
export const MAX_EXPERIENCE_YEARS = 60;
export const BIO_MAX = 300;
export const MAX_PORTFOLIO = 6;
const FILE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const FILE_PATH_MAX = 512;

/** An ImageKit reference ({ fileId, filePath }), or null when the shape is wrong. */
export function imageRef(value: unknown): ImageRef | null {
  if (typeof value !== "object" || value === null) return null;
  const { fileId, filePath } = value as Record<string, unknown>;
  if (typeof fileId !== "string" || !FILE_ID_PATTERN.test(fileId)) return null;
  if (typeof filePath !== "string" || !filePath.startsWith("/") || filePath.length > FILE_PATH_MAX) return null;
  return { fileId, filePath };
}
const PLACE_MAX = 60;
const OTHER_CRAFT_MAX = 50;
const MAX_SPECIALTIES = 11;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

function validName(
  errors: CraftsmanFieldError[],
  field: CraftsmanField,
  raw: unknown,
  max: number,
): string | null {
  const value = cleanName(raw);
  if (!value) {
    errors.push({ field, code: "required" });
    return null;
  }
  if (value.length > max || !NAME_PATTERN.test(value)) {
    errors.push({ field, code: "invalid" });
    return null;
  }
  return value;
}

/** A list of unique strings, or null when the value isn't an array of strings. */
function stringList(value: unknown): string[] | null {
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) return null;
  return [...new Set(value)];
}

/** Keeps line breaks, drops other control/format characters, and trims. Empty → null. */
function cleanBio(value: string): string | null {
  const cleaned = value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\p{Cf}]|[^\P{Cc}\n]/gu, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return cleaned || null;
}

/** The editable professional profile (Phase 5): replaces bio, photo and portfolio together. */
export type ProfileEditInput = { bio: string | null; photo: ImageRef | null; portfolio: ImageRef[] };

export function validateProfileEdit(
  body: unknown,
): { ok: true; value: ProfileEditInput } | { ok: false; errors: CraftsmanFieldError[] } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", code: "invalid_body" }] };
  }
  const input = body as Record<string, unknown>;
  const errors: CraftsmanFieldError[] = [];

  let bio: string | null = null;
  if (input.bio !== undefined && input.bio !== null) {
    if (typeof input.bio !== "string") errors.push({ field: "bio", code: "invalid" });
    else {
      bio = cleanBio(input.bio);
      if (bio && [...bio].length > BIO_MAX) errors.push({ field: "bio", code: "too_long" });
    }
  }

  let photo: ImageRef | null = null;
  if (input.photo !== undefined && input.photo !== null) {
    photo = imageRef(input.photo);
    if (!photo) errors.push({ field: "photo", code: "invalid" });
  }

  const portfolio: ImageRef[] = [];
  if (input.portfolio !== undefined && input.portfolio !== null) {
    if (!Array.isArray(input.portfolio)) errors.push({ field: "portfolio", code: "invalid" });
    else if (input.portfolio.length > MAX_PORTFOLIO) errors.push({ field: "portfolio", code: "too_many" });
    else {
      const seen = new Set<string>(photo ? [photo.fileId] : []);
      for (const entry of input.portfolio as unknown[]) {
        const ref = imageRef(entry);
        if (!ref || seen.has(ref.fileId)) {
          errors.push({ field: "portfolio", code: "invalid" });
          break;
        }
        seen.add(ref.fileId);
        portfolio.push(ref);
      }
    }
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { bio, photo, portfolio } };
}

/** Primary craft, specialties and the typed "other" name: shared by onboarding and the Phase 5 edit. */
export type CraftsInput = Pick<CraftsmanProfileInput, "primaryCraft" | "specialties" | "otherCraftName">;

function checkCrafts(
  input: Record<string, unknown>,
  catalog: Pick<Catalog, "crafts">,
  errors: CraftsmanFieldError[],
): CraftsInput {
  const primaryCraft = typeof input.primaryCraft === "string" ? input.primaryCraft : "";
  if (!primaryCraft) errors.push({ field: "primaryCraft", code: "required" });
  else if (!catalog.crafts.has(primaryCraft)) errors.push({ field: "primaryCraft", code: "not_found" });

  const specialtiesRaw = input.specialties === undefined ? [] : stringList(input.specialties);
  let specialties: string[] = [];
  if (!specialtiesRaw) {
    errors.push({ field: "specialties", code: "invalid" });
  } else {
    // The primary craft is not also a specialty.
    specialties = specialtiesRaw.filter((s) => s !== primaryCraft);
    if (specialties.some((s) => !catalog.crafts.has(s))) errors.push({ field: "specialties", code: "not_found" });
    else if (specialties.length > MAX_SPECIALTIES) errors.push({ field: "specialties", code: "too_many" });
  }

  const needsOther = primaryCraft === OTHER_CRAFT || specialties.includes(OTHER_CRAFT);
  let otherCraftName: string | null = null;
  if (needsOther) {
    otherCraftName = validName(errors, "otherCraftName", input.otherCraftName, OTHER_CRAFT_MAX);
  }
  return { primaryCraft, specialties, otherCraftName };
}

/** PUT /api/craftsman/crafts: primary craft, specialties and "other" name, replaced together. */
export function validateCraftsEdit(
  body: unknown,
  catalog: Pick<Catalog, "crafts">,
): { ok: true; value: CraftsInput } | { ok: false; errors: CraftsmanFieldError[] } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", code: "invalid_body" }] };
  }
  const errors: CraftsmanFieldError[] = [];
  const value = checkCrafts(body as Record<string, unknown>, catalog, errors);
  return errors.length ? { ok: false, errors } : { ok: true, value };
}

/** Service area and working hours: shared by onboarding and the Phase 5 edit. */
export type AreaHoursInput = Pick<CraftsmanProfileInput, "mainCommune" | "servedCommunes" | "workingHours">;

function checkAreaHours(
  input: Record<string, unknown>,
  catalog: Pick<Catalog, "communes">,
  errors: CraftsmanFieldError[],
): AreaHoursInput {
  // --- Service area ---
  const mainCommune = typeof input.mainCommune === "string" ? input.mainCommune : "";
  if (!mainCommune) errors.push({ field: "mainCommune", code: "required" });
  else if (!catalog.communes.has(mainCommune)) errors.push({ field: "mainCommune", code: "not_found" });

  const servedRaw = stringList(input.servedCommunes ?? []);
  let servedCommunes: string[] = [];
  if (!servedRaw) {
    errors.push({ field: "servedCommunes", code: "invalid" });
  } else if (servedRaw.some((c) => !catalog.communes.has(c))) {
    errors.push({ field: "servedCommunes", code: "not_found" });
  } else {
    // The main commune is always served: add it when the app didn't send it.
    servedCommunes = mainCommune && !servedRaw.includes(mainCommune) ? [mainCommune, ...servedRaw] : servedRaw;
    if (servedCommunes.length === 0) errors.push({ field: "servedCommunes", code: "required" });
  }

  // --- Working hours ---
  const workingHours: CraftsmanProfileInput["workingHours"] = [];
  if (!Array.isArray(input.workingHours) || input.workingHours.length === 0) {
    errors.push({ field: "workingHours", code: input.workingHours === undefined ? "required" : "invalid" });
  } else {
    const seen = new Set<number>();
    for (const entry of input.workingHours as unknown[]) {
      const e = (typeof entry === "object" && entry !== null ? entry : {}) as Record<string, unknown>;
      const { weekday, start, end } = e;
      if (
        typeof weekday !== "number" ||
        !Number.isInteger(weekday) ||
        weekday < 0 ||
        weekday > 6 ||
        seen.has(weekday) ||
        typeof start !== "string" ||
        typeof end !== "string" ||
        !TIME_PATTERN.test(start) ||
        !TIME_PATTERN.test(end)
      ) {
        errors.push({ field: "workingHours", code: "invalid" });
        break;
      }
      if (minutes(end) <= minutes(start)) {
        errors.push({ field: "workingHours", code: "end_before_start" });
        break;
      }
      seen.add(weekday);
      workingHours.push({ weekday, start, end });
    }
  }
  workingHours.sort((a, b) => a.weekday - b.weekday);
  return { mainCommune, servedCommunes, workingHours };
}

/** PUT /api/craftsman/area-hours: main commune, served communes and working hours, replaced together. */
export function validateAreaHoursEdit(
  body: unknown,
  catalog: Pick<Catalog, "communes">,
): { ok: true; value: AreaHoursInput } | { ok: false; errors: CraftsmanFieldError[] } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", code: "invalid_body" }] };
  }
  const errors: CraftsmanFieldError[] = [];
  const value = checkAreaHours(body as Record<string, unknown>, catalog, errors);
  return errors.length ? { ok: false, errors } : { ok: true, value };
}

export function validateCraftsmanProfile(
  body: unknown,
  catalog: Catalog,
  now: Date = new Date(),
): CraftsmanValidationResult {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", code: "invalid_body" }] };
  }
  const input = body as Record<string, unknown>;
  const errors: CraftsmanFieldError[] = [];

  // --- Personal information ---
  const firstName = validName(errors, "firstName", input.firstName, NAME_MAX);
  const lastName = validName(errors, "lastName", input.lastName, NAME_MAX);
  const birthPlace = validName(errors, "birthPlace", input.birthPlace, PLACE_MAX);

  const birthDate = typeof input.birthDate === "string" ? input.birthDate : "";
  const birth = parseIsoDate(birthDate);
  if (!birth) {
    errors.push({ field: "birthDate", code: birthDate ? "invalid" : "required" });
  } else {
    const today = todayIn(undefined, now);
    const age = ageOn(birth, today);
    if (compareDates(birth, today) > 0) errors.push({ field: "birthDate", code: "future" });
    else if (age > OLDEST_PLAUSIBLE_AGE) errors.push({ field: "birthDate", code: "invalid" });
    else if (age < MIN_CRAFTSMAN_AGE) errors.push({ field: "birthDate", code: "too_young" });
  }

  const experienceYears = input.experienceYears;
  if (
    typeof experienceYears !== "number" ||
    !Number.isInteger(experienceYears) ||
    experienceYears < 0 ||
    experienceYears > MAX_EXPERIENCE_YEARS
  ) {
    errors.push({ field: "experienceYears", code: experienceYears === undefined ? "required" : "invalid" });
  }

  const qualification = input.qualification;
  if (!QUALIFICATIONS.includes(qualification as Qualification)) {
    errors.push({ field: "qualification", code: qualification === undefined ? "required" : "invalid" });
  }

  const { primaryCraft, specialties, otherCraftName } = checkCrafts(input, catalog, errors);

  const { mainCommune, servedCommunes, workingHours } = checkAreaHours(input, catalog, errors);

  if (input.availableNow !== undefined && typeof input.availableNow !== "boolean") {
    errors.push({ field: "availableNow", code: "invalid" });
  }

  // --- Optional profile ---
  let bio: string | null = null;
  if (input.bio !== undefined && input.bio !== null) {
    if (typeof input.bio !== "string") errors.push({ field: "bio", code: "invalid" });
    else {
      bio = cleanBio(input.bio);
      if (bio && [...bio].length > BIO_MAX) errors.push({ field: "bio", code: "too_long" });
    }
  }

  let photo: ImageRef | null = null;
  if (input.photo !== undefined && input.photo !== null) {
    photo = imageRef(input.photo);
    if (!photo) errors.push({ field: "photo", code: "invalid" });
  }

  const portfolio: ImageRef[] = [];
  if (input.portfolio !== undefined && input.portfolio !== null) {
    if (!Array.isArray(input.portfolio)) {
      errors.push({ field: "portfolio", code: "invalid" });
    } else if (input.portfolio.length > MAX_PORTFOLIO) {
      errors.push({ field: "portfolio", code: "too_many" });
    } else {
      const seen = new Set<string>(photo ? [photo.fileId] : []);
      for (const entry of input.portfolio as unknown[]) {
        const ref = imageRef(entry);
        if (!ref || seen.has(ref.fileId)) {
          errors.push({ field: "portfolio", code: "invalid" });
          break;
        }
        seen.add(ref.fileId);
        portfolio.push(ref);
      }
    }
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      firstName: firstName!,
      lastName: lastName!,
      birthDate,
      birthPlace: birthPlace!,
      experienceYears: experienceYears as number,
      qualification: qualification as Qualification,
      primaryCraft,
      specialties,
      otherCraftName,
      mainCommune,
      servedCommunes,
      workingHours,
      availableNow: input.availableNow === true,
      bio,
      photo,
      portfolio,
    },
  };
}
