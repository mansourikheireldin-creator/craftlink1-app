import { sql } from "drizzle-orm";
import { db } from "@/db";
import { blockedBetween } from "@/lib/safety";

/** Whether either user blocked the other (Phase 10). */
export async function isBlocked(a: string, b: string): Promise<boolean> {
  const result = await db.execute<{ blocked: boolean }>(sql`select ${blockedBetween(a, b)} as blocked`);
  return Boolean(result.rows[0]?.blocked);
}
