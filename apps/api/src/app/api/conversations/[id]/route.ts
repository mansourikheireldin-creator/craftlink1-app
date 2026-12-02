import { requireClerkUserId } from "@/lib/auth";
import { getConversationSummary, listMessages, loadConversation, markRead } from "@/lib/chat/queries";
import { ApiError, handler, json, preflight } from "@/lib/http";
import { ensureUser } from "@/lib/users";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Ctx = { params: Promise<{ id: string }> };

/**
 * GET /api/conversations/:id?after=<ISO time>
 * The conversation header and its messages (only newer ones with `after`, for polling). Opening
 * it marks the other side's messages as read.
 */
export const GET = handler<Ctx>("GET /api/conversations/:id", async (req, ctx) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const { id } = await ctx.params;
  if (!UUID_PATTERN.test(id)) throw new ApiError(404, "not_found");
  const ref = await loadConversation(id, user);
  if (!ref) throw new ApiError(404, "not_found");

  const afterParam = new URL(req.url).searchParams.get("after");
  const after = afterParam ? new Date(afterParam) : null;
  if (after && Number.isNaN(after.getTime())) throw new ApiError(400, "invalid_after");

  await markRead(id, user.id);
  const [conversation, messages] = await Promise.all([getConversationSummary(ref, user), listMessages(id, user.id, after)]);
  return json(req, { conversation, messages });
});

export const OPTIONS = preflight;
