import { sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { REPORT_REASONS, REPORT_TARGETS, blocks, users, type ReportReason, type ReportTarget } from "@/db/schema";

/**
 * True when either user blocked the other (Phase 10). Blocking hides people from each other
 * (directory, job matching, conversation list) and stops chats between them.
 */
export function blockedBetween(a: string | SQLWrapper, b: string | SQLWrapper): SQL {
  return sql`exists (select 1 from ${blocks} where (${blocks.blockerUserId} = ${a} and ${blocks.blockedUserId} = ${b}) or (${blocks.blockerUserId} = ${b} and ${blocks.blockedUserId} = ${a}))`;
}

/** True when the user isn't banned by an admin (Phase 12). */
export function notBanned(userId: string | SQLWrapper): SQL {
  return sql`not exists (select 1 from ${users} where ${users.id} = ${userId} and ${users.bannedAt} is not null)`;
}

export type ReportInput = { targetType: ReportTarget; targetId: string; reason: ReportReason; details: string | null };

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const REPORT_DETAILS_MAX = 500;

export function validateReport(body: unknown): { ok: true; value: ReportInput } | { ok: false; code: string } {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return { ok: false, code: "invalid_body" };
  const { targetType, targetId, reason, details } = body as Record<string, unknown>;
  if (!REPORT_TARGETS.includes(targetType as ReportTarget)) return { ok: false, code: "invalid_target" };
  if (typeof targetId !== "string" || !UUID_PATTERN.test(targetId)) return { ok: false, code: "invalid_target" };
  if (!REPORT_REASONS.includes(reason as ReportReason)) return { ok: false, code: "invalid_reason" };
  let text: string | null = null;
  if (details !== undefined && details !== null) {
    if (typeof details !== "string") return { ok: false, code: "invalid_details" };
    text = details.normalize("NFC").replace(/[\p{Cf}]|[^\P{Cc}\n]/gu, "").trim() || null;
    if (text && [...text].length > REPORT_DETAILS_MAX) return { ok: false, code: "details_too_long" };
  }
  return {
    ok: true,
    value: { targetType: targetType as ReportTarget, targetId: targetId.toLowerCase(), reason: reason as ReportReason, details: text },
  };
}
