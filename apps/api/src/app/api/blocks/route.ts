import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { blocks, clientProfiles, craftsmanProfiles, users } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { loadConversation } from "@/lib/chat/queries";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** GET /api/blocks: the people the signed-in user blocked, newest first (Phase 10). */
export const GET = handler("GET /api/blocks", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const rows = await db
    .select({
      userId: blocks.blockedUserId,
      // The name they show in the app: craftsman profile, else client profile, else Clerk's.
      name: sql<string>`coalesce(
        ${craftsmanProfiles.firstName} || ' ' || ${craftsmanProfiles.lastName},
        ${clientProfiles.firstName} || ' ' || ${clientProfiles.lastName},
        nullif(trim(coalesce(${users.firstName}, '') || ' ' || coalesce(${users.lastName}, '')), ''),
        'مستخدم'
      )`,
      createdAt: blocks.createdAt,
    })
    .from(blocks)
    .innerJoin(users, eq(users.id, blocks.blockedUserId))
    .leftJoin(craftsmanProfiles, eq(craftsmanProfiles.userId, blocks.blockedUserId))
    .leftJoin(clientProfiles, eq(clientProfiles.userId, blocks.blockedUserId))
    .where(eq(blocks.blockerUserId, user.id))
    .orderBy(desc(blocks.createdAt));
  return json(req, { blocked: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) });
});

/**
 * POST /api/blocks  { craftsmanId } | { conversationId }
 * Blocks a craftsman (from their profile) or the other person in a chat. Blocking twice is fine.
 */
export const POST = handler("POST /api/blocks", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const body = (await readJson(req)) as { craftsmanId?: unknown; conversationId?: unknown } | null;

  let target: string | null = null;
  if (typeof body?.craftsmanId === "string" && UUID_PATTERN.test(body.craftsmanId)) {
    const craftsman = await db.query.craftsmanProfiles.findFirst({
      where: eq(craftsmanProfiles.id, body.craftsmanId),
      columns: { userId: true },
    });
    target = craftsman?.userId ?? null;
  } else if (typeof body?.conversationId === "string" && UUID_PATTERN.test(body.conversationId)) {
    target = (await loadConversation(body.conversationId, user))?.counterpartUserId ?? null;
  } else {
    throw new ApiError(400, "invalid_body");
  }
  if (!target) throw new ApiError(404, "not_found");
  if (target === user.id) throw new ApiError(409, "self");

  await db.insert(blocks).values({ blockerUserId: user.id, blockedUserId: target }).onConflictDoNothing();
  return json(req, { blockedUserId: target }, 201);
});

export const OPTIONS = preflight;
