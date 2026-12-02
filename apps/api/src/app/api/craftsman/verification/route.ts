import { eq } from "drizzle-orm";
import { db } from "@/db";
import { craftsmanCertificates, craftsmanProfiles } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { verifyUserImage } from "@/lib/imagekit";
import { requireCraftsman } from "@/lib/jobs/craftsman-queries";
import { imageRef, type ImageRef } from "@/lib/onboarding/craftsman-validation";
import { loadOnboardingState } from "@/lib/onboarding/state";
import { ensureUser } from "@/lib/users";

const MAX_CERTIFICATES = 5;

/** 1–5 distinct ImageKit references, or null when the body is wrong. */
function certificateList(body: unknown): ImageRef[] | null {
  const list = (body as { certificates?: unknown } | null)?.certificates;
  if (!Array.isArray(list) || list.length < 1 || list.length > MAX_CERTIFICATES) return null;
  const refs = list.map(imageRef);
  if (refs.some((r) => r === null)) return null;
  const ids = new Set(refs.map((r) => r!.fileId));
  return ids.size === refs.length ? (refs as ImageRef[]) : null;
}

/**
 * POST /api/craftsman/verification  { certificates: [{ fileId, filePath }] }
 * The craftsman sends certificates for review (Phase 9). They must be PRIVATE ImageKit files in the
 * user's folder. Replaces any earlier submission and sets the status to pending; a verified
 * craftsman can't resubmit.
 */
export const POST = handler("POST /api/craftsman/verification", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const profileId = await requireCraftsman(user);

  const profile = await db.query.craftsmanProfiles.findFirst({
    where: eq(craftsmanProfiles.id, profileId),
    columns: { verificationStatus: true },
  });
  if (profile?.verificationStatus === "verified") throw new ApiError(409, "already_verified");

  const refs = certificateList(await readJson(req));
  if (!refs) throw new ApiError(422, "invalid_certificates");
  const files = await Promise.all(refs.map((r) => verifyUserImage(r, user.id, { private: true })));

  const now = new Date();
  // One transaction: the new set replaces the old one, and the status becomes pending.
  await db.batch([
    db.delete(craftsmanCertificates).where(eq(craftsmanCertificates.profileId, profileId)),
    db.insert(craftsmanCertificates).values(files.map((f) => ({ profileId, fileId: f.fileId, filePath: f.filePath }))),
    db
      .update(craftsmanProfiles)
      .set({ verificationStatus: "pending", verificationNote: null, verificationSubmittedAt: now, updatedAt: now })
      .where(eq(craftsmanProfiles.id, profileId)),
  ]);

  return json(req, { state: await loadOnboardingState(user) });
});

export const OPTIONS = preflight;
