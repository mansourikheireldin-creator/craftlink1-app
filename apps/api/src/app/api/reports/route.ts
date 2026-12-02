import { db } from "@/db";
import { reports } from "@/db/schema";
import { requireClerkUserId } from "@/lib/auth";
import { loadConversation } from "@/lib/chat/queries";
import { ApiError, handler, json, preflight, readJson } from "@/lib/http";
import { validateReport } from "@/lib/safety";
import { ensureUser } from "@/lib/users";

/**
 * POST /api/reports  { targetType, targetId, reason, details? }
 * Reports a craftsman profile, job, message, review or user (Phase 10). Admins review reports in
 * the admin panel (Phase 11).
 */
export const POST = handler("POST /api/reports", async (req) => {
  const user = await ensureUser(await requireClerkUserId(req));
  const result = validateReport(await readJson(req));
  if (!result.ok) throw new ApiError(422, result.code);
  const report = { ...result.value };
  // From a chat the app reports "the other person" by conversation id: store their user id instead.
  if (report.targetType === "user") {
    const conversation = await loadConversation(report.targetId, user);
    if (conversation) report.targetId = conversation.counterpartUserId;
  }
  await db.insert(reports).values({ reporterUserId: user.id, ...report });
  return json(req, { ok: true }, 201);
});

export const OPTIONS = preflight;
