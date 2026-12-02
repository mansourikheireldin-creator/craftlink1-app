import { imageRef, type ImageRef } from "@/lib/onboarding/craftsman-validation";

/** POST /api/conversations/:id/messages (Phase 7). */
export type MessageInput =
  | { kind: "text"; body: string }
  | { kind: "image"; image: ImageRef }
  | { kind: "location"; latitude: number; longitude: number };

export const MESSAGE_MAX = 2000;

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

export function validateMessage(body: unknown): { ok: true; value: MessageInput } | { ok: false; code: string } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false, code: "invalid_body" };
  const input = body as Record<string, unknown>;
  const kind = input.kind ?? "text";

  if (kind === "text") {
    const text = typeof input.body === "string" ? cleanText(input.body) : "";
    if (!text) return { ok: false, code: "empty" };
    if ([...text].length > MESSAGE_MAX) return { ok: false, code: "too_long" };
    return { ok: true, value: { kind, body: text } };
  }
  if (kind === "image") {
    const image = imageRef(input.image);
    return image ? { ok: true, value: { kind, image } } : { ok: false, code: "invalid_image" };
  }
  if (kind === "location") {
    const { latitude, longitude } = input;
    if (!finite(latitude) || !finite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      return { ok: false, code: "invalid_location" };
    }
    return { ok: true, value: { kind, latitude, longitude } };
  }
  return { ok: false, code: "invalid_kind" };
}
