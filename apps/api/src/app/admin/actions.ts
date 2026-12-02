"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { craftsmanProfiles, reports } from "@/db/schema";
import { requireAdmin } from "@/lib/admin";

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
  revalidatePath("/admin/verification");
  revalidatePath("/admin");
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
