import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { blocks } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ userId: string }> };

/** DELETE /api/blocks/:userId: unblocks someone the signed-in user blocked (Phase 10). */
export const DELETE = handler<Ctx>("DELETE /api/blocks/:userId", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const { userId } = await ctx.params;
  if (!UUID_PATTERN.test(userId)) throw new ApiError(404, "not_found");
  await db.delete(blocks).where(and(eq(blocks.blockerUserId, user.id), eq(blocks.blockedUserId, userId)));
  return json(req, { ok: true });
});

export const OPTIONS = preflight;
