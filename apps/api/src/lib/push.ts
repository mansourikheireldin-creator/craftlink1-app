import { inArray } from "drizzle-orm";
import { db } from "@/db";
import { pushTokens } from "@/db/schema";

/**
 * Push notifications through Expo's push service (https://docs.expo.dev/push-notifications/sending-notifications/).
 * `data.url` is the app route to open when the notification is tapped (e.g. "/jobs/<id>").
 */
export type PushMessage = { title: string; body: string; data?: { url?: string } };

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const CHUNK = 100; // Expo accepts at most 100 messages per request.

type Ticket = { status: "ok" | "error"; details?: { error?: string } };

/** Sends one message to every device of these users. Dead tokens (uninstalled apps) are removed. */
export async function sendPush(userIds: string[], message: PushMessage): Promise<{ sent: number; removed: number }> {
  if (userIds.length === 0) return { sent: 0, removed: 0 };
  const rows = await db.select({ token: pushTokens.token }).from(pushTokens).where(inArray(pushTokens.userId, userIds));
  const tokens = rows.map((r) => r.token);
  const dead: string[] = [];
  let sent = 0;

  for (let i = 0; i < tokens.length; i += CHUNK) {
    const batch = tokens.slice(i, i + CHUNK);
    const res = await fetch(EXPO_PUSH_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(batch.map((to) => ({ to, sound: "default", ...message }))),
    });
    if (!res.ok) throw new Error(`Expo push failed with HTTP ${res.status}`);
    const { data } = (await res.json()) as { data?: Ticket[] };
    (data ?? []).forEach((ticket, j) => {
      if (ticket.status === "ok") sent += 1;
      else if (ticket.details?.error === "DeviceNotRegistered") dead.push(batch[j]);
    });
  }

  if (dead.length) await db.delete(pushTokens).where(inArray(pushTokens.token, dead));
  return { sent, removed: dead.length };
}
