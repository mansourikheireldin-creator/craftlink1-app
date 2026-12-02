import { JOB_URGENCIES, type JobUrgency } from "@/db/schema";
import { imageRef, type Catalog, type ImageRef } from "@/lib/onboarding/craftsman-validation";

/** POST /api/jobs: a client's request. */
export type JobInput = {
  craftSlug: string;
  communeSlug: string;
  description: string;
  urgency: JobUrgency;
  /** Optional GPS point. */
  location: { latitude: number; longitude: number } | null;
  /** Already uploaded to ImageKit by the app; the route confirms ownership. At most MAX_JOB_PHOTOS. */
  photos: ImageRef[];
};

export type JobField = keyof JobInput | "body";
export type JobFieldError = { field: JobField; code: string };

export const DESCRIPTION_MIN = 10;
export const DESCRIPTION_MAX = 1000;
export const MAX_JOB_PHOTOS = 5;

/** Keeps line breaks, drops other control/format characters, collapses blank lines, trims. */
function cleanText(value: string): string {
  return value
    .normalize("NFC")
    .replace(/\r\n?/g, "\n")
    .replace(/[\p{Cf}]|[^\P{Cc}\n]/gu, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** PUT /api/craftsman/jobs/:id/offer: a craftsman's estimate and message. */
export type OfferInput = { priceDzd: number; message: string };
export const PRICE_MAX = 10_000_000;
export const OFFER_MESSAGE_MAX = 500;

export function validateOffer(body: unknown): { ok: true; value: OfferInput } | { ok: false; errors: { field: string; code: string }[] } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", code: "invalid_body" }] };
  }
  const input = body as Record<string, unknown>;
  const errors: { field: string; code: string }[] = [];

  const price = input.priceDzd;
  if (price === undefined || price === null) errors.push({ field: "priceDzd", code: "required" });
  else if (!Number.isInteger(price) || (price as number) < 1 || (price as number) > PRICE_MAX) {
    errors.push({ field: "priceDzd", code: "invalid" });
  }

  const message = typeof input.message === "string" ? cleanText(input.message) : "";
  if (!message) errors.push({ field: "message", code: "required" });
  else if ([...message].length > OFFER_MESSAGE_MAX) errors.push({ field: "message", code: "too_long" });

  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { priceDzd: price as number, message } };
}

export function validateJob(
  body: unknown,
  catalog: Catalog,
): { ok: true; value: JobInput } | { ok: false; errors: JobFieldError[] } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return { ok: false, errors: [{ field: "body", code: "invalid_body" }] };
  }
  const input = body as Record<string, unknown>;
  const errors: JobFieldError[] = [];

  const craftSlug = typeof input.craftSlug === "string" ? input.craftSlug : "";
  if (!craftSlug) errors.push({ field: "craftSlug", code: "required" });
  else if (!catalog.crafts.has(craftSlug)) errors.push({ field: "craftSlug", code: "not_found" });

  const communeSlug = typeof input.communeSlug === "string" ? input.communeSlug : "";
  if (!communeSlug) errors.push({ field: "communeSlug", code: "required" });
  else if (!catalog.communes.has(communeSlug)) errors.push({ field: "communeSlug", code: "not_found" });

  const description = typeof input.description === "string" ? cleanText(input.description) : "";
  const length = [...description].length;
  if (!description) errors.push({ field: "description", code: "required" });
  else if (length < DESCRIPTION_MIN) errors.push({ field: "description", code: "too_short" });
  else if (length > DESCRIPTION_MAX) errors.push({ field: "description", code: "too_long" });

  const urgency = input.urgency === undefined ? "normal" : input.urgency;
  if (!JOB_URGENCIES.includes(urgency as JobUrgency)) errors.push({ field: "urgency", code: "invalid" });

  let location: JobInput["location"] = null;
  if (input.location !== undefined && input.location !== null) {
    const { latitude, longitude } = (typeof input.location === "object" ? input.location : {}) as Record<string, unknown>;
    if (!finite(latitude) || !finite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      errors.push({ field: "location", code: "invalid" });
    } else location = { latitude, longitude };
  }

  const photos: ImageRef[] = [];
  if (input.photos !== undefined && input.photos !== null) {
    if (!Array.isArray(input.photos)) errors.push({ field: "photos", code: "invalid" });
    else if (input.photos.length > MAX_JOB_PHOTOS) errors.push({ field: "photos", code: "too_many" });
    else {
      const seen = new Set<string>();
      for (const entry of input.photos as unknown[]) {
        const ref = imageRef(entry);
        if (!ref || seen.has(ref.fileId)) {
          errors.push({ field: "photos", code: "invalid" });
          break;
        }
        seen.add(ref.fileId);
        photos.push(ref);
      }
    }
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { craftSlug, communeSlug, description, urgency: urgency as JobUrgency, location, photos } };
}
