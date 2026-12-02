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
