import { inngest } from "@/inngest/client";

/** Background events that send push notifications (handled in src/inngest/notify.ts). */
export type CraftEvents = {
  "craft/job.created": { jobId: string };
  "craft/offer.sent": { offerId: string };
  "craft/offer.accepted": { offerId: string };
  "craft/offer.completed": { offerId: string };
  "craft/message.sent": { messageId: string };
  "craft/verification.decided": { profileId: string };
};

/**
 * Queues a background event. Best effort: the user's action already succeeded, so a failure to
 * queue only costs a notification and is logged instead of failing the request.
 */
export async function emit<K extends keyof CraftEvents>(name: K, data: CraftEvents[K]): Promise<void> {
  try {
    await inngest.send({ name, data });
  } catch (err) {
    console.error(`[api] could not queue ${name}`, err instanceof Error ? err.message : err);
  }
}
