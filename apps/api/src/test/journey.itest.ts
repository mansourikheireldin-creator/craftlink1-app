/**
 * End-to-end journey through the real API (Phase 14):
 * post a request → matching craftsman sees it and sends an offer → client accepts → chat →
 * both sides mark the work done → client reviews → craftsman's rating updates.
 * Along the way, people who aren't part of the job must not see any of it.
 */
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { call, catalog, cleanup, db, emitted, schema, seedClient, seedCraftsman, type TestUser } from "./harness";

const route = (p: string) => import(`@/app/api/${p}/route`);

describe("client ↔ craftsman journey", async () => {
  let c: Awaited<ReturnType<typeof catalog>>;
  let client: TestUser;
  let otherClient: TestUser;
  let craftsman: Awaited<ReturnType<typeof seedCraftsman>>;
  let wrongCraft: Awaited<ReturnType<typeof seedCraftsman>>;
  let wrongCommune: Awaited<ReturnType<typeof seedCraftsman>>;
  let jobId = "";
  let offerId = "";
  let conversationId = "";

  before(async () => {
    await cleanup();
    c = await catalog();
    client = await seedClient();
    otherClient = await seedClient();
    craftsman = await seedCraftsman(c.craftA, [c.communeA]);
    wrongCraft = await seedCraftsman(c.craftB, [c.communeA]);
    wrongCommune = await seedCraftsman(c.craftA, [c.communeB]);
  });
  after(cleanup);

  it("rejects signed-out requests", async () => {
    const { GET } = await route("jobs");
    assert.equal((await call(GET, null)).status, 401);
  });

  it("lets the client post a request", async () => {
    const { POST } = await route("jobs");
    const res = await call(POST, client, {
      method: "POST",
      body: { craftSlug: c.craftA, communeSlug: c.communeA, description: "تسرب ماء تحت المغسلة في المطبخ", urgency: "normal", location: null, photos: [] },
    });
    assert.equal(res.status, 201, JSON.stringify(res.json));
    jobId = res.json.id;
    assert.ok(emitted.some((e) => e.name === "craft/job.created"));
  });

  it("shows the request only to craftsmen with the same craft and commune", async () => {
    const { GET } = await route("craftsman/jobs");
    const ids = async (who: TestUser) => ((await call(GET, who)).json.jobs as { id: string }[]).map((j) => j.id);
    assert.ok((await ids(craftsman)).includes(jobId));
    assert.ok(!(await ids(wrongCraft)).includes(jobId));
    assert.ok(!(await ids(wrongCommune)).includes(jobId));

    const detail = await route("craftsman/jobs/[id]");
    assert.equal((await call(detail.GET, wrongCraft, { params: { id: jobId } })).status, 404);
  });

  it("keeps the request private to its client", async () => {
    const { GET } = await route("jobs/[id]");
    assert.equal((await call(GET, client, { params: { id: jobId } })).status, 200);
    assert.equal((await call(GET, otherClient, { params: { id: jobId } })).status, 404);
  });

  it("lets the matching craftsman send an offer, but not the others", async () => {
    const { PUT } = await route("craftsman/jobs/[id]/offer");
    const body = { priceDzd: 4500, message: "أستطيع المجيء غدًا صباحًا" };
    assert.equal((await call(PUT, wrongCraft, { method: "PUT", body, params: { id: jobId } })).status, 404);
    const res = await call(PUT, craftsman, { method: "PUT", body, params: { id: jobId } });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    offerId = res.json.job.myOffer.id;
    assert.equal(res.json.job.myOffer.status, "pending");
  });

  it("lets only the job's client accept the offer", async () => {
    const { POST } = await route("jobs/[id]/offers/[offerId]/accept");
    const params = { id: jobId, offerId };
    assert.equal((await call(POST, otherClient, { method: "POST", body: { closeOthers: true }, params })).status, 404);
    const res = await call(POST, client, { method: "POST", body: { closeOthers: true }, params });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(res.json.job.status, "in_progress");
    // Accepting twice is refused by the state machine.
    assert.equal((await call(POST, client, { method: "POST", body: { closeOthers: true }, params })).status, 409);
  });

  it("opens a private chat between the two", async () => {
    const start = await route("conversations");
    const res = await call(start.POST, client, { method: "POST", body: { craftsmanId: craftsman.profileId, jobId } });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    conversationId = res.json.id;

    const messages = await route("conversations/[id]/messages");
    const sent = await call(messages.POST, client, { method: "POST", body: { kind: "text", body: "مرحبا، متى تأتي؟" }, params: { id: conversationId } });
    assert.equal(sent.status, 201, JSON.stringify(sent.json));

    const thread = await route("conversations/[id]");
    const seen = await call(thread.GET, craftsman, { params: { id: conversationId } });
    assert.equal(seen.status, 200);
    assert.ok((seen.json.messages as { body: string | null }[]).some((m) => m.body === "مرحبا، متى تأتي؟"));

    // Nobody else can read or write in it.
    assert.equal((await call(thread.GET, otherClient, { params: { id: conversationId } })).status, 404);
    assert.equal((await call(thread.GET, wrongCraft, { params: { id: conversationId } })).status, 404);
    assert.equal(
      (await call(messages.POST, otherClient, { method: "POST", body: { kind: "text", body: "hi" }, params: { id: conversationId } })).status,
      404,
    );
  });

  it("refuses a review before the work is done", async () => {
    const { POST } = await route("offers/[offerId]/review");
    assert.equal((await call(POST, client, { method: "POST", body: { rating: 5 }, params: { offerId } })).status, 409);
  });

  it("completes the job when one side asks and the other confirms", async () => {
    const { POST } = await route("offers/[offerId]/done");
    assert.equal((await call(POST, otherClient, { method: "POST", params: { offerId } })).status, 404);
    assert.equal((await call(POST, craftsman, { method: "POST", params: { offerId } })).status, 200);
    // Asking again while waiting changes nothing.
    assert.equal((await call(POST, craftsman, { method: "POST", params: { offerId } })).status, 200);
    const done = await call(POST, client, { method: "POST", params: { offerId } });
    assert.equal(done.status, 200, JSON.stringify(done.json));
    assert.equal(done.json.job.status, "completed");
    assert.ok(emitted.some((e) => e.name === "craft/offer.completed"));
  });

  it("lets only the client review, once, and updates the craftsman's rating", async () => {
    const { POST } = await route("offers/[offerId]/review");
    assert.equal((await call(POST, craftsman, { method: "POST", body: { rating: 5 }, params: { offerId } })).status, 403);
    const res = await call(POST, client, { method: "POST", body: { rating: 4, comment: "عمل نظيف وسريع" }, params: { offerId } });
    assert.equal(res.status, 201, JSON.stringify(res.json));
    assert.equal((await call(POST, client, { method: "POST", body: { rating: 5 }, params: { offerId } })).status, 409);

    const { eq } = await import("drizzle-orm");
    const profile = await db.query.craftsmanProfiles.findFirst({ where: eq(schema.craftsmanProfiles.id, craftsman.profileId) });
    assert.equal(profile?.ratingCount, 1);
    assert.equal(profile?.ratingSum, 4);
  });
});
