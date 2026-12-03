/**
 * Integration-test harness (Phase 14). Runs the real route handlers against the Neon "test"
 * branch (DATABASE_URL from .env.test). Only two things are replaced, inside the test process:
 *  - lib/auth.ts: the test says who is signed in with `Authorization: Bearer <clerkId>` instead of a
 *    real Clerk token (production code is unchanged);
 *  - lib/events.ts: Inngest events are recorded instead of sent.
 * Every test user has a clerk_id starting "test_", so cleanup never touches real rows.
 */
import { randomUUID } from "node:crypto";
import path from "node:path";
import { mock } from "node:test";
import { pathToFileURL } from "node:url";

if (!process.env.DATABASE_URL?.includes("ep-morning-bird")) {
  // Refuse to run anywhere but the dedicated test branch.
  throw new Error("Integration tests must run against the Neon test branch (npm run test:integration).");
}

export const emitted: { name: string; data: unknown }[] = [];

const fileUrl = (rel: string) => pathToFileURL(path.resolve(rel)).href;

mock.module(fileUrl("src/lib/auth.ts"), {
  namedExports: {
    requireClerkUserId: async (req: Request) => {
      const { ApiError } = await import("@/lib/http");
      const id = (req.headers.get("authorization") ?? "").replace(/^Bearer /, "");
      if (!id.startsWith("test_")) throw new ApiError(401, "unauthenticated");
      return id;
    },
  },
});

mock.module(fileUrl("src/lib/events.ts"), {
  namedExports: {
    emit: async (name: string, data: unknown) => {
      emitted.push({ name, data });
    },
  },
});

// Loaded after the mocks above are registered, so route modules pick up the mocked auth/events.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { db } = require("@/db") as typeof import("@/db");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const schema = require("@/db/schema") as typeof import("@/db/schema");
import { and, asc, like, lt, ne } from "drizzle-orm";
export { db, schema };

/** Two real communes and two real crafts from the reference tables. */
export async function catalog() {
  const communes = await db.select({ slug: schema.communes.slug }).from(schema.communes).orderBy(asc(schema.communes.slug)).limit(2);
  const crafts = await db
    .select({ slug: schema.crafts.slug })
    .from(schema.crafts)
    .where(ne(schema.crafts.slug, "other"))
    .orderBy(asc(schema.crafts.sortOrder))
    .limit(2);
  return { communeA: communes[0]!.slug, communeB: communes[1]!.slug, craftA: crafts[0]!.slug, craftB: crafts[1]!.slug };
}

/** Test files run in parallel: each one only creates and deletes its own users. */
const RUN = `test_${randomUUID().slice(0, 8)}_`;

/** Deletes this run's users (cascading to their data), plus leftovers from crashed runs. */
export async function cleanup() {
  await db.delete(schema.users).where(like(schema.users.clerkId, `${RUN}%`));
  await db
    .delete(schema.users)
    .where(and(like(schema.users.clerkId, "test\\_%"), lt(schema.users.createdAt, new Date(Date.now() - 60 * 60 * 1000))));
}

export type TestUser = { clerkId: string; userId: string };

/** A client who finished onboarding. */
export async function seedClient(birthDate = "1995-05-05"): Promise<TestUser> {
  const clerkId = `${RUN}${randomUUID()}`;
  const [u] = await db.insert(schema.users).values({ clerkId, role: "client" }).returning({ id: schema.users.id });
  await db.insert(schema.clientProfiles).values({
    userId: u!.id,
    firstName: "عميل",
    lastName: "اختبار",
    birthDate,
    onboardingCompletedAt: new Date(),
  });
  return { clerkId, userId: u!.id };
}

/** A craftsman with one craft, serving the given communes. */
export async function seedCraftsman(craft: string, communes: string[]): Promise<TestUser & { profileId: string }> {
  const clerkId = `${RUN}${randomUUID()}`;
  const [u] = await db.insert(schema.users).values({ clerkId, role: "craftsman" }).returning({ id: schema.users.id });
  const [p] = await db
    .insert(schema.craftsmanProfiles)
    .values({
      userId: u!.id,
      firstName: "حرفي",
      lastName: "اختبار",
      birthDate: "1990-01-01",
      birthPlace: "بومرداس",
      experienceYears: 5,
      qualification: "experience_only",
      mainCommuneSlug: communes[0]!,
    })
    .returning({ id: schema.craftsmanProfiles.id });
  await db.insert(schema.craftsmanCrafts).values({ profileId: p!.id, craftSlug: craft, isPrimary: true });
  await db.insert(schema.craftsmanServiceCommunes).values(communes.map((communeSlug) => ({ profileId: p!.id, communeSlug })));
  return { clerkId, userId: u!.id, profileId: p!.id };
}

type Handler = (req: Request, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;

/** Calls a route handler as `who` (or signed out with null) and returns the status and JSON body. */
export async function call(
  handler: unknown,
  who: TestUser | null,
  { method = "GET", body, params = {} }: { method?: string; body?: unknown; params?: Record<string, string> } = {},
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (who) headers.authorization = `Bearer ${who.clerkId}`;
  const req = new Request("http://test.local/api", { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const res = await (handler as Handler)(req, { params: Promise.resolve(params) });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : null };
}
