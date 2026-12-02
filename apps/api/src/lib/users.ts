import { createClerkClient } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type User } from "@/db/schema";
import { ApiError } from "./http";

/**
 * Returns the `users` row for a Clerk user, creating it if the clerk/user.created sync hasn't
 * landed yet (webhooks can lag, or not reach a local dev server).
 *
 * This does not compete with the Inngest sync: both insert with ON CONFLICT on the unique
 * clerk_id, so exactly one row ever exists, and the row is filled with the same Clerk fields the
 * webhook would write. Later clerk/user.updated events keep refreshing those fields.
 */
export async function ensureUser(clerkId: string): Promise<User> {
  const existing = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  // Phase 12: an admin banned this account (Clerk also blocks its sign-in).
  if (existing?.bannedAt) throw new ApiError(403, "account_banned");
  if (existing) return existing;

  const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
  const u = await clerk.users.getUser(clerkId);
  const primaryEmail =
    u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId) ?? u.emailAddresses[0];

  await db
    .insert(users)
    .values({
      clerkId,
      email: primaryEmail?.emailAddress ?? null,
      firstName: u.firstName ?? null,
      lastName: u.lastName ?? null,
      imageUrl: u.imageUrl ?? null,
    })
    .onConflictDoNothing({ target: users.clerkId });

  const row = await db.query.users.findFirst({ where: eq(users.clerkId, clerkId) });
  if (!row) throw new Error("users row missing after insert");
  return row;
}
