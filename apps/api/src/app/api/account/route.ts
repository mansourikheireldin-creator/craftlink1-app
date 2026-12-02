import { createClerkClient } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { deleteUserFolder } from "@/lib/imagekit";
import { ensureUser } from "@/lib/users";

/**
 * DELETE /api/account  { confirm: "DELETE" }
 * Deletes the signed-in account (Phase 12; required by both app stores):
 * - the users row, which cascades to profiles, jobs, offers, chats, blocks and certificates;
 *   reviews the user wrote stay on the craftsman's profile, anonymised (client_user_id → null);
 * - every photo they uploaded (their ImageKit folder);
 * - the Clerk account, so they are signed out everywhere.
 */
export const DELETE = handler("DELETE /api/account", async (req) => {
  const clerkId = await requireClerkUserId(req);
  const body = (await readJson(req)) as { confirm?: unknown } | null;
  if (body?.confirm !== "DELETE") throw new ApiError(400, "confirmation_required");
  const user = await ensureUser(clerkId);

  await db.delete(users).where(eq(users.id, user.id));
  try {
    await deleteUserFolder(user.id);
  } catch (err) {
    // The account is already gone; leftover photos are cleaned by the clerk/user.deleted job.
    console.error("[api] account deletion: photo cleanup failed", err instanceof Error ? err.message : err);
  }
  await createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY }).users.deleteUser(clerkId);

  return json(req, { deleted: true });
});

export const OPTIONS = preflight;
