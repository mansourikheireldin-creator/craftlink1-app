/**
 * Query-string filters for the craftsman directory (GET /api/craftsmen).
 * Pure parsing, so it can be tested without a database.
 */

export type DirectoryFilters = {
  /** Craft slug: craftsmen who list it as primary craft or specialty. */
  craft: string | null;
  /** Commune slug: craftsmen who serve it. */
  commune: string | null;
  /** Only craftsmen whose "available now" switch is on. */
  availableNow: boolean;
  /** Free text matched against names, craft names (AR/FR/EN) and typed "Other" craft names. */
  q: string | null;
  limit: number;
  offset: number;
};

export type FilterError = { field: keyof DirectoryFilters; code: string };

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 50;
export const Q_MAX = 50;
/** Deep paging isn't useful for a beta of a few dozen craftsmen and keeps queries cheap. */
const MAX_OFFSET = 1000;
/** Catalog slugs are lowercase words joined by "_" or "-" (e.g. "appliance_repair"). */
const SLUG_PATTERN = /^[a-z0-9_-]{1,64}$/;

function slugParam(errors: FilterError[], field: "craft" | "commune", raw: string | null): string | null {
  if (raw === null || raw === "") return null;
  if (!SLUG_PATTERN.test(raw)) {
    errors.push({ field, code: "invalid" });
    return null;
  }
  return raw;
}

function intParam(
  errors: FilterError[],
  field: "limit" | "offset",
  raw: string | null,
  fallback: number,
  min: number,
  max: number,
): number {
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    errors.push({ field, code: "invalid" });
    return fallback;
  }
  return n;
}

export function parseDirectoryFilters(
  params: URLSearchParams,
): { ok: true; value: DirectoryFilters } | { ok: false; errors: FilterError[] } {
  const errors: FilterError[] = [];

  const craft = slugParam(errors, "craft", params.get("craft"));
  const commune = slugParam(errors, "commune", params.get("commune"));

  const availableRaw = params.get("available");
  let availableNow = false;
  if (availableRaw === "1" || availableRaw === "true") availableNow = true;
  else if (availableRaw !== null && availableRaw !== "" && availableRaw !== "0" && availableRaw !== "false") {
    errors.push({ field: "availableNow", code: "invalid" });
  }

  // Collapse whitespace and drop control characters; an empty search is no search.
  const qRaw = (params.get("q") ?? "").normalize("NFC").replace(/\p{C}/gu, "").replace(/\s+/g, " ").trim();
  let q: string | null = qRaw || null;
  if (q && [...q].length > Q_MAX) {
    errors.push({ field: "q", code: "too_long" });
    q = null;
  }

  const limit = intParam(errors, "limit", params.get("limit"), DEFAULT_LIMIT, 1, MAX_LIMIT);
  const offset = intParam(errors, "offset", params.get("offset"), 0, 0, MAX_OFFSET);

  if (errors.length) return { ok: false, errors };
  return { ok: true, value: { craft, commune, availableNow, q, limit, offset } };
}

/** Escapes LIKE wildcards so a typed "%" or "_" matches itself. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
