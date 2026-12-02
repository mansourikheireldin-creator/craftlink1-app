import { db } from "@/db";
import { jobPhotos, jobs } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { verifyUserImage } from "@/lib/imagekit";
import { listMyJobs, requireClient } from "@/lib/jobs/queries";
import { validateJob } from "@/lib/jobs/validation";
import { loadCatalogSlugs } from "@/lib/onboarding/catalog";
import { emit } from "@/lib/events";
import { ensureUser } from "@/lib/users";

/** GET /api/jobs: the signed-in client's own requests, newest first. */
export const GET = handler("GET /api/jobs", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  await requireClient(user);
  return json(req, { jobs: await listMyJobs(user.id) });
});

/**
 * POST /api/jobs  { craftSlug, communeSlug, description, urgency, location, photos }
 * A client posts a request (Phase 6). Photos must already be on ImageKit in the user's folder.
 */
export const POST = handler("POST /api/jobs", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  await requireClient(user);

  const result = validateJob(await readJson(req), await loadCatalogSlugs());
  if (!result.ok) throw new ApiError(422, "validation_failed", result.errors);
  const v = result.value;

  const photos = await Promise.all(v.photos.map((img) => verifyUserImage(img, user.id)));
  const jobId = crypto.randomUUID();

  // neon-http runs a batch as one transaction: the job and its photos are saved together.
  await db.batch([
    db.insert(jobs).values({
      id: jobId,
      clientUserId: user.id,
      craftSlug: v.craftSlug,
      communeSlug: v.communeSlug,
      description: v.description,
      urgency: v.urgency,
      latitude: v.location?.latitude ?? null,
      longitude: v.location?.longitude ?? null,
    }),
    ...(photos.length
      ? [db.insert(jobPhotos).values(photos.map((p, position) => ({ jobId, fileId: p.fileId, filePath: p.filePath, position })))]
      : []),
  ]);

  await emit("craft/job.created", { jobId });
  return json(req, { id: jobId, jobs: await listMyJobs(user.id) }, 201);
});

export const OPTIONS = preflight;
