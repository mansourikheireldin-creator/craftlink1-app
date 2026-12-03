/**
 * Access rules through the real API (Phase 14): blocks, bans and the active mode.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { call, catalog, cleanup, db, schema, seedClient, seedCraftsman, type TestUser } from "./harness";

const route = (p: string) => import(`@/app/api/${p}/route`);

describe("blocks, bans and modes", async () => {
  let c: Awaited<ReturnType<typeof catalog>>;
  let client: TestUser;
  let craftsman: Awaited<ReturnType<typeof seedCraftsman>>;

  const postJob = async (who: TestUser) => {
    const { POST } = await route("jobs");
    return call(POST, who, {
      method: "POST",
      body: { craftSlug: c.craftA, communeSlug: c.communeA, description: "دهان غرفة نوم صغيرة", urgency: "urgent", location: null, photos: [] },
    });
  };

  before(async () => {
    await cleanup();
    c = await catalog();
    client = await seedClient();
    craftsman = await seedCraftsman(c.craftA, [c.communeA]);
  });
  after(cleanup);

  it("hides each side from the other after a block, and unblocking restores it", async () => {
    const job = await postJob(client);
    assert.equal(job.status, 201);
    const jobs = await route("craftsman/jobs");
    const visible = async () => ((await call(jobs.GET, craftsman)).json.jobs as { id: string }[]).some((j) => j.id === job.json.id);
    assert.equal(await visible(), true);

    const start = await route("conversations");
    const convo = await call(start.POST, client, { method: "POST", body: { craftsmanId: craftsman.profileId } });
    assert.equal(convo.status, 200);

    const blocks = await route("blocks");
    assert.equal((await call(blocks.POST, client, { method: "POST", body: { craftsmanId: craftsman.profileId } })).status, 201);

    assert.equal(await visible(), false, "a blocked client's request must not reach the craftsman");
    assert.equal((await call(start.POST, client, { method: "POST", body: { craftsmanId: craftsman.profileId } })).status, 403);
    const messages = await route("conversations/[id]/messages");
    const send = (who: TestUser) =>
      call(messages.POST, who, { method: "POST", body: { kind: "text", body: "رسالة" }, params: { id: convo.json.id } });
    assert.equal((await send(craftsman)).status, 403, "the blocked side can't write either");

    const unblock = await route("blocks/[userId]");
    assert.equal((await call(unblock.DELETE, client, { method: "DELETE", params: { userId: craftsman.userId } })).status, 200);
    assert.equal(await visible(), true);
    assert.equal((await send(craftsman)).status, 201);
  });

  it("refuses everything for a banned account", async () => {
    const banned = await seedClient();
    const { eq } = await import("drizzle-orm");
    await db.update(schema.users).set({ bannedAt: new Date() }).where(eq(schema.users.id, banned.userId));
    const { GET } = await route("jobs");
    const res = await call(GET, banned);
    assert.equal(res.status, 403);
    assert.equal(res.json.error.code, "account_banned");
  });

  it("only lets a client post requests and only a craftsman send offers", async () => {
    const asCraftsman = await postJob(craftsman);
    assert.equal(asCraftsman.status, 409);
    assert.equal(asCraftsman.json.error.code, "client_mode_required");

    const job = await postJob(client);
    const { PUT } = await route("craftsman/jobs/[id]/offer");
    const res = await call(PUT, client, { method: "PUT", body: { priceDzd: 1000, message: "عرض" }, params: { id: job.json.id } });
    assert.equal(res.status, 409);
    assert.equal(res.json.error.code, "craftsman_mode_required");
  });

  it("refuses a craftsman offering on their own request", async () => {
    // Same account with both profiles: a client request is never shown to its own author.
    const both = await seedCraftsman(c.craftA, [c.communeA]);
    await db.insert(schema.clientProfiles).values({
      userId: both.userId,
      firstName: "حساب",
      lastName: "مزدوج",
      birthDate: "1990-01-01",
      onboardingCompletedAt: new Date(),
    });
    const { eq } = await import("drizzle-orm");
    await db.update(schema.users).set({ role: "client" }).where(eq(schema.users.id, both.userId));
    const job = await postJob(both);
    assert.equal(job.status, 201);
    await db.update(schema.users).set({ role: "craftsman" }).where(eq(schema.users.id, both.userId));

    const detail = await route("craftsman/jobs/[id]");
    assert.equal((await call(detail.GET, both, { params: { id: job.json.id } })).status, 404);
  });
});
