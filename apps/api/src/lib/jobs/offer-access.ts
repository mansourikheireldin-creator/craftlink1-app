import { eq } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanProfiles, jobs, offers, type User } from "@/db/schema";
import { ApiError } from "@/lib/http";
import type { Side } from "./rules";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An offer and which side of it the signed-in user is on (the job's client or the craftsman). 404 otherwise. */
export async function loadOfferForUser(offerId: string, user: User) {
  if (!UUID_PATTERN.test(offerId)) throw new ApiError(404, "not_found");
  const [row] = await db
    .select({
      id: offers.id,
      jobId: offers.jobId,
      status: offers.status,
      doneRequestedBy: offers.doneRequestedBy,
      completedAt: offers.completedAt,
      craftsmanProfileId: offers.craftsmanProfileId,
      craftsmanUserId: craftsmanProfiles.userId,
      clientUserId: jobs.clientUserId,
    })
    .from(offers)
    .innerJoin(jobs, eq(jobs.id, offers.jobId))
    .innerJoin(craftsmanProfiles, eq(craftsmanProfiles.id, offers.craftsmanProfileId))
    .where(eq(offers.id, offerId))
    .limit(1);
  if (!row) throw new ApiError(404, "not_found");

  let side: Side;
  if (row.clientUserId === user.id && user.role !== "craftsman") side = "client";
  else if (row.craftsmanUserId === user.id && user.role === "craftsman") side = "craftsman";
  else throw new ApiError(404, "not_found");
  return { offer: row, side };
}
