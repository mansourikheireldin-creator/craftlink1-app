import { requireClerkUserId } from "@/lib/auth";
import { createUploadAuth, userFolder } from "@/lib/imagekit";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { ensureUser } from "@/lib/users";

/** A profile photo plus a full portfolio (6) is the most one screen uploads at once. */
const MAX_UPLOADS = 7;

/**
 * GET /api/uploads/imagekit-auth?count=N
 * Signed parameters for N direct uploads to ImageKit (one token per file), plus the folder the
 * files must go to. The server later checks that saved files really are in that folder.
 */
export const GET = handler("GET /api/uploads/imagekit-auth", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));

  const raw = new URL(req.url).searchParams.get("count") ?? "1";
  const count = Number(raw);
  if (!Number.isInteger(count) || count < 1 || count > MAX_UPLOADS) {
    throw new ApiError(400, "invalid_count");
  }

  return json(req, { ...createUploadAuth(count), folder: userFolder(user.id) });
});

export const OPTIONS = preflight;
