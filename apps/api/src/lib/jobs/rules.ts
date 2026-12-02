import type { JobStatus, OfferStatus } from "@/db/schema";

/**
 * Job and offer state machine (Phase 6), enforced on the server:
 * - an offer can be accepted while it is pending and the job is open or in progress;
 *   the job then moves to in_progress;
 * - after accepting, the client either closes the job to new offers (other pending offers are
 *   declined) or keeps it open to accept more craftsmen;
 * - the client can cancel an open or in-progress job; pending offers are then declined.
 */
export function acceptRefusal(job: { status: JobStatus }, offer: { status: OfferStatus }): string | null {
  if (job.status !== "open" && job.status !== "in_progress") return "job_not_active";
  if (offer.status !== "pending") return "offer_not_pending";
  return null;
}

export function cancelRefusal(job: { status: JobStatus }): string | null {
  return job.status === "open" || job.status === "in_progress" ? null : "job_not_active";
}

// ---------- Phase 8: marking work done, and reviews ----------

export type Side = "client" | "craftsman";
type OfferProgress = { status: OfferStatus; doneRequestedBy: Side | null; completedAt: Date | null };

/**
 * "Done" on an accepted offer: the first side to press it asks, the other side confirms.
 * Pressing again while waiting for the other side changes nothing.
 */
export function doneAction(offer: OfferProgress, side: Side): "request" | "confirm" | "waiting" | { refusal: string } {
  if (offer.status !== "accepted") return { refusal: "offer_not_accepted" };
  if (offer.completedAt) return { refusal: "already_completed" };
  if (!offer.doneRequestedBy) return "request";
  return offer.doneRequestedBy === side ? "waiting" : "confirm";
}

/** The client reviews a completed offer once. */
export function reviewRefusal(offer: OfferProgress, alreadyReviewed: boolean): string | null {
  if (offer.status !== "accepted" || !offer.completedAt) return "not_completed";
  if (alreadyReviewed) return "already_reviewed";
  return null;
}

export const REVIEW_COMMENT_MAX = 1000;

export function validateReview(
  body: unknown,
): { ok: true; value: { rating: number; comment: string | null } } | { ok: false; code: string } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false, code: "invalid_body" };
  const { rating, comment } = body as Record<string, unknown>;
  if (!Number.isInteger(rating) || (rating as number) < 1 || (rating as number) > 5) return { ok: false, code: "invalid_rating" };
  let text: string | null = null;
  if (comment !== undefined && comment !== null) {
    if (typeof comment !== "string") return { ok: false, code: "invalid_comment" };
    text =
      comment
        .normalize("NFC")
        .replace(/\r\n?/g, "\n")
        .replace(/[\p{Cf}]|[^\P{Cc}\n]/gu, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim() || null;
    if (text && [...text].length > REVIEW_COMMENT_MAX) return { ok: false, code: "comment_too_long" };
  }
  return { ok: true, value: { rating: rating as number, comment: text } };
}
