"use server";

import { createClerkClient } from "@clerk/nextjs/server";
import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { craftsmanProfiles, jobs, offers, reports, users } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";
import { emit } from "@/lib/events";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function idFrom(form: FormData, key: string): string {
  const id = form.get(key);
  if (typeof id !== "string" || !UUID_PATTERN.test(id)) throw new Error("invalid id");
  return id;
}

/** Approves a pending verification: the craftsman gets the "verified" badge. */
export async function approveVerification(form: FormData) {
  await requireAdmin();
  const profileId = idFrom(form, "profileId");
  const now = new Date();
  await db
    .update(craftsmanProfiles)
    .set({ verificationStatus: "verified", verificationNote: null, verifiedAt: now, updatedAt: now })
    .where(and(eq(craftsmanProfiles.id, profileId), eq(craftsmanProfiles.verificationStatus, "pending")));
  await emit("craft/verification.decided", { profileId });
  revalidatePath("/admin/verification");
  revalidatePath("/admin");
}

/** Rejects a pending verification with a reason the craftsman sees in the app. */
export async function rejectVerification(form: FormData) {
  await requireAdmin();
  const profileId = idFrom(form, "profileId");
  const note = String(form.get("note") ?? "").trim().slice(0, 300) || "الوثائق غير واضحة أو غير كافية.";
  await db
    .update(craftsmanProfiles)
    .set({ verificationStatus: "rejected", verificationNote: note, updatedAt: new Date() })
    .where(and(eq(craftsmanProfiles.id, profileId), eq(craftsmanProfiles.verificationStatus, "pending")));
  await emit("craft/verification.decided", { profileId });
  revalidatePath("/admin/verification");
  revalidatePath("/admin");
}

const clerk = () => createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });

/**
 * Bans an account (Phase 12): the API refuses it, it disappears from search and job matching, and
 * Clerk blocks its sign-in and ends its sessions.
 */
export async function banUser(form: FormData) {
  await requireAdmin();
  const userId = idFrom(form, "userId");
  const [user] = await db
    .update(users)
    .set({ bannedAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning({ clerkId: users.clerkId });
  if (user) await clerk().users.banUser(user.clerkId);
  revalidatePath("/admin/reports");
  revalidatePath("/admin/users");
}

export async function unbanUser(form: FormData) {
  await requireAdmin();
  const userId = idFrom(form, "userId");
  const [user] = await db
    .update(users)
    .set({ bannedAt: null, updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning({ clerkId: users.clerkId });
  if (user) await clerk().users.unbanUser(user.clerkId);
  revalidatePath("/admin/users");
}

/** Cancels a reported request: it leaves every craftsman's list and its pending offers are declined. */
export async function cancelJobAsAdmin(form: FormData) {
  await requireAdmin();
  const jobId = idFrom(form, "jobId");
  const now = new Date();
  await db.batch([
    db
      .update(jobs)
      .set({ status: "cancelled", cancelledAt: now, offersClosed: true, updatedAt: now })
      .where(and(eq(jobs.id, jobId), inArray(jobs.status, ["open", "in_progress"]))),
    db
      .update(offers)
      .set({ status: "declined", updatedAt: now })
      .where(and(eq(offers.jobId, jobId), eq(offers.status, "pending"))),
  ]);
  revalidatePath("/admin/reports");
  revalidatePath("/admin/jobs");
}

/** Closes a report as handled ("resolved") or not actionable ("dismissed"). */
export async function closeReport(form: FormData) {
  await requireAdmin();
  const reportId = idFrom(form, "reportId");
  const status = form.get("status") === "resolved" ? "resolved" : "dismissed";
  await db.update(reports).set({ status }).where(and(eq(reports.id, reportId), eq(reports.status, "open")));
  revalidatePath("/admin/reports");
  revalidatePath("/admin");
}
