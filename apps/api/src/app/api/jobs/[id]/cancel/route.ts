import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { jobs, offers } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { getMyJob, requireClient } from "@/lib/jobs/queries";
import { cancelRefusal } from "@/lib/jobs/rules";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

/** POST /api/jobs/:id/cancel: the client cancels an active job; pending offers are declined. */
export const POST = handler<Ctx>("POST /api/jobs/:id/cancel", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  await requireClient(user);
  const { id } = await ctx.params;
  if (!UUID_PATTERN.test(id)) throw new ApiError(404, "not_found");

  const job = await db.query.jobs.findFirst({
    where: and(eq(jobs.id, id), eq(jobs.clientUserId, user.id)),
    columns: { status: true },
  });
  if (!job) throw new ApiError(404, "not_found");
  const refusal = cancelRefusal(job);
  if (refusal) throw new ApiError(409, refusal);

  const now = new Date();
  await db.batch([
    db
      .update(jobs)
      .set({ status: "cancelled", cancelledAt: now, offersClosed: true, updatedAt: now })
      .where(eq(jobs.id, id)),
    db
      .update(offers)
      .set({ status: "declined", updatedAt: now })
      .where(and(eq(offers.jobId, id), eq(offers.status, "pending"))),
  ]);

  return json(req, { job: await getMyJob(id, user.id) });
});

export const OPTIONS = preflight;
