import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  clientProfiles,
  communes,
  conversations,
  crafts,
  craftsmanCrafts,
  craftsmanProfiles,
  craftsmanServiceCommunes,
  jobs,
  messages,
  offers,
  reviews,
  users,
} from "@/db/schema";
import { isBlocked } from "@/lib/blocks";
import type { CraftEvents } from "@/lib/events";
import { sendPush } from "@/lib/push";
import { blockedBetween, notBanned } from "@/lib/safety";
import { inngest } from "./client";

/**
 * Push notifications (Phase 6–9 follow-ups). Each function reads fresh data, so a late or retried
 * run never sends stale text, and each push links to the screen that shows the thing.
 */

const data = <K extends keyof CraftEvents>(event: { data: unknown }) => event.data as CraftEvents[K];

/** A new request → craftsmen in that craft and commune (in craftsman mode, not blocked or banned). */
export const notifyJobCreated = inngest.createFunction(
  { id: "notify-job-created", triggers: [{ event: "craft/job.created" }] },
  async ({ event, step }) => {
    const { jobId } = data<"craft/job.created">(event);
    const job = await step.run("load-job", async () => {
      const [row] = await db
        .select({
          clientUserId: jobs.clientUserId,
          craftSlug: jobs.craftSlug,
          communeSlug: jobs.communeSlug,
          urgency: jobs.urgency,
          status: jobs.status,
          craftAr: crafts.nameAr,
          communeAr: communes.nameAr,
        })
        .from(jobs)
        .innerJoin(crafts, eq(crafts.slug, jobs.craftSlug))
        .innerJoin(communes, eq(communes.slug, jobs.communeSlug))
        .where(eq(jobs.id, jobId));
      return row ?? null;
    });
    if (!job || job.status !== "open") return { skipped: true };

    const recipients = await step.run("find-craftsmen", async () => {
      const rows = await db
        .select({ userId: craftsmanProfiles.userId })
        .from(craftsmanProfiles)
        .innerJoin(users, eq(users.id, craftsmanProfiles.userId))
        .where(
          and(
            eq(users.role, "craftsman"),
            sql`${craftsmanProfiles.userId} <> ${job.clientUserId}`,
            sql`exists (select 1 from ${craftsmanCrafts} where ${craftsmanCrafts.profileId} = ${craftsmanProfiles.id} and ${craftsmanCrafts.craftSlug} = ${job.craftSlug})`,
            sql`exists (select 1 from ${craftsmanServiceCommunes} where ${craftsmanServiceCommunes.profileId} = ${craftsmanProfiles.id} and ${craftsmanServiceCommunes.communeSlug} = ${job.communeSlug})`,
            sql`not ${blockedBetween(craftsmanProfiles.userId, job.clientUserId)}`,
            notBanned(craftsmanProfiles.userId),
          ),
        );
      return rows.map((r) => r.userId);
    });

    return step.run("send", () =>
      sendPush(recipients, {
        title: job.urgency === "urgent" ? `طلب مستعجل: ${job.craftAr}` : `طلب جديد: ${job.craftAr}`,
        body: `عميل في ${job.communeAr} يحتاج ${job.craftAr}. أرسل عرضك الآن.`,
        data: { url: `/craftsman/jobs/${jobId}` },
      }),
    );
  },
);

/** Loads an offer with both sides' user ids and the craftsman's name. */
async function loadOffer(offerId: string) {
  const [row] = await db
    .select({
      jobId: offers.jobId,
      priceDzd: offers.priceDzd,
      clientUserId: jobs.clientUserId,
      craftsmanUserId: craftsmanProfiles.userId,
      craftsmanName: craftsmanProfiles.firstName,
      craftAr: crafts.nameAr,
    })
    .from(offers)
    .innerJoin(jobs, eq(jobs.id, offers.jobId))
    .innerJoin(crafts, eq(crafts.slug, jobs.craftSlug))
    .innerJoin(craftsmanProfiles, eq(craftsmanProfiles.id, offers.craftsmanProfileId))
    .where(eq(offers.id, offerId));
  return row ?? null;
}

/** A new or updated offer → the client. */
export const notifyOfferSent = inngest.createFunction(
  { id: "notify-offer-sent", triggers: [{ event: "craft/offer.sent" }] },
  async ({ event, step }) => {
    const { offerId } = data<"craft/offer.sent">(event);
    const offer = await step.run("load-offer", () => loadOffer(offerId));
    if (!offer) return { skipped: true };
    return step.run("send", () =>
      sendPush([offer.clientUserId], {
        title: "عرض جديد على طلبك",
        body: `${offer.craftsmanName} أرسل عرضاً لطلب ${offer.craftAr}: ${offer.priceDzd} د.ج`,
        data: { url: `/jobs/${offer.jobId}` },
      }),
    );
  },
);

/** An accepted offer → the craftsman. */
export const notifyOfferAccepted = inngest.createFunction(
  { id: "notify-offer-accepted", triggers: [{ event: "craft/offer.accepted" }] },
  async ({ event, step }) => {
    const { offerId } = data<"craft/offer.accepted">(event);
    const offer = await step.run("load-offer", () => loadOffer(offerId));
    if (!offer) return { skipped: true };
    return step.run("send", () =>
      sendPush([offer.craftsmanUserId], {
        title: "تم قبول عرضك 🎉",
        body: `قبل العميل عرضك لطلب ${offer.craftAr}. راسله لترتيب الموعد.`,
        data: { url: `/craftsman/jobs/${offer.jobId}` },
      }),
    );
  },
);

/** Completed work → a review reminder for the client a day later, unless they already reviewed. */
export const remindReview = inngest.createFunction(
  { id: "remind-review", triggers: [{ event: "craft/offer.completed" }] },
  async ({ event, step }) => {
    const { offerId } = data<"craft/offer.completed">(event);
    await step.sleep("wait-a-day", "24h");
    const pending = await step.run("check-review", async () => {
      const offer = await loadOffer(offerId);
      if (!offer) return null;
      const review = await db.query.reviews.findFirst({ where: eq(reviews.offerId, offerId), columns: { id: true } });
      return review ? null : offer;
    });
    if (!pending) return { skipped: true };
    return step.run("send", () =>
      sendPush([pending.clientUserId], {
        title: "كيف كان العمل؟",
        body: `قيّم ${pending.craftsmanName} لمساعدة العملاء الآخرين.`,
        data: { url: `/jobs/${pending.jobId}` },
      }),
    );
  },
);

/** A chat message → the other person (not when either blocked the other). */
export const notifyMessage = inngest.createFunction(
  { id: "notify-message", triggers: [{ event: "craft/message.sent" }] },
  async ({ event, step }) => {
    const { messageId } = data<"craft/message.sent">(event);
    const msg = await step.run("load-message", async () => {
      const [row] = await db
        .select({
          conversationId: messages.conversationId,
          senderUserId: messages.senderUserId,
          kind: messages.kind,
          body: messages.body,
          clientUserId: conversations.clientUserId,
          craftsmanUserId: craftsmanProfiles.userId,
          craftsmanName: craftsmanProfiles.firstName,
          clientName: clientProfiles.firstName,
        })
        .from(messages)
        .innerJoin(conversations, eq(conversations.id, messages.conversationId))
        .innerJoin(craftsmanProfiles, eq(craftsmanProfiles.id, conversations.craftsmanProfileId))
        .leftJoin(clientProfiles, eq(clientProfiles.userId, conversations.clientUserId))
        .where(eq(messages.id, messageId));
      return row ?? null;
    });
    if (!msg) return { skipped: true };
    if (await step.run("check-block", () => isBlocked(msg.clientUserId, msg.craftsmanUserId))) return { skipped: true };

    const fromClient = msg.senderUserId === msg.clientUserId;
    const preview = msg.kind === "image" ? "📷 صورة" : msg.kind === "location" ? "📍 موقع" : (msg.body ?? "").slice(0, 120);
    return step.run("send", () =>
      sendPush([fromClient ? msg.craftsmanUserId : msg.clientUserId], {
        title: (fromClient ? msg.clientName : msg.craftsmanName) ?? "رسالة جديدة",
        body: preview,
        data: { url: `/chat/${msg.conversationId}` },
      }),
    );
  },
);

/** An admin's verification decision → the craftsman. */
export const notifyVerification = inngest.createFunction(
  { id: "notify-verification", triggers: [{ event: "craft/verification.decided" }] },
  async ({ event, step }) => {
    const { profileId } = data<"craft/verification.decided">(event);
    const profile = await step.run("load-profile", async () => {
      const row = await db.query.craftsmanProfiles.findFirst({
        where: eq(craftsmanProfiles.id, profileId),
        columns: { userId: true, verificationStatus: true, verificationNote: true },
      });
      return row ?? null;
    });
    if (!profile || (profile.verificationStatus !== "verified" && profile.verificationStatus !== "rejected")) {
      return { skipped: true };
    }
    const verified = profile.verificationStatus === "verified";
    return step.run("send", () =>
      sendPush([profile.userId], {
        title: verified ? "تم توثيق حسابك ✓" : "لم يُقبل طلب التوثيق",
        body: verified ? "تظهر الآن علامة «موثّق» على ملفك." : (profile.verificationNote ?? "يمكنك إرسال وثائق أوضح."),
        data: { url: "/craftsman/verification" },
      }),
    );
  },
);

export const notifyFunctions = [
  notifyJobCreated,
  notifyOfferSent,
  notifyOfferAccepted,
  remindReview,
  notifyMessage,
  notifyVerification,
];
