import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { pushTokens } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { ensureUser } from "@/lib/users";

const TOKEN_PATTERN = /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,}\]$/;

function parse(body: unknown): { token: string; platform: "ios" | "android" } {
  const { token, platform } = (body ?? {}) as { token?: unknown; platform?: unknown };
  if (typeof token !== "string" || !TOKEN_PATTERN.test(token)) throw new ApiError(422, "invalid_token");
  if (platform !== "ios" && platform !== "android") throw new ApiError(422, "invalid_platform");
  return { token, platform };
}

/**
 * PUT /api/push-token  { token, platform }
 * Saves this device's Expo push token for the signed-in user. A token moves to whoever is signed
 * in on the device now, so a shared phone never gets the previous user's notifications.
 */
export const PUT = handler("PUT /api/push-token", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const { token, platform } = parse(await readJson(req));
  await db
    .insert(pushTokens)
    .values({ token, userId: user.id, platform })
    .onConflictDoUpdate({ target: pushTokens.token, set: { userId: user.id, platform, updatedAt: new Date() } });
  return json(req, { ok: true });
});

/** DELETE /api/push-token  { token }: called on sign-out so the device stops receiving this user's pushes. */
export const DELETE = handler("DELETE /api/push-token", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const { token } = (await readJson(req)) as { token?: unknown };
  if (typeof token !== "string") throw new ApiError(422, "invalid_token");
  await db.delete(pushTokens).where(and(eq(pushTokens.token, token), eq(pushTokens.userId, user.id)));
  return json(req, { ok: true });
});

export const OPTIONS = preflight;
