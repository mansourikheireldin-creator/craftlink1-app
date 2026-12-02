import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Catalog } from "@/lib/onboarding/craftsman-validation";
import { validateJob } from "./validation";

const catalog: Catalog = { crafts: new Set(["plumber", "electrician"]), communes: new Set(["boumerdes", "dellys"]) };
const valid = { craftSlug: "plumber", communeSlug: "dellys", description: "  تسرب ماء تحت المغسلة \r\n في المطبخ  " };
const codes = (r: ReturnType<typeof validateJob>) => (r.ok ? [] : r.errors.map((e) => `${e.field}:${e.code}`));

describe("validateJob", () => {
  it("accepts a minimal request and fills the defaults", () => {
    const r = validateJob(valid, catalog);
    assert.ok(r.ok);
    assert.equal(r.value.description, "تسرب ماء تحت المغسلة \n في المطبخ");
    assert.equal(r.value.urgency, "normal");
    assert.equal(r.value.location, null);
    assert.deepEqual(r.value.photos, []);
  });

  it("keeps an optional location and up to 5 photos", () => {
    const photos = [1, 2].map((n) => ({ fileId: `f${n}`, filePath: `/craftsmen/u1/j${n}.jpg` }));
    const r = validateJob({ ...valid, urgency: "urgent", location: { latitude: 36.76, longitude: 3.47 }, photos }, catalog);
    assert.ok(r.ok);
    assert.deepEqual(r.value.location, { latitude: 36.76, longitude: 3.47 });
    assert.equal(r.value.photos.length, 2);
  });

  it("rejects unknown choices, short or long text, and bad extras", () => {
    assert.deepEqual(codes(validateJob({ ...valid, craftSlug: "pilot", communeSlug: "" }, catalog)), [
      "craftSlug:not_found",
      "communeSlug:required",
    ]);
    assert.deepEqual(codes(validateJob({ ...valid, description: "قصير" }, catalog)), ["description:too_short"]);
    assert.deepEqual(codes(validateJob({ ...valid, description: "ب".repeat(1001) }, catalog)), ["description:too_long"]);
    assert.deepEqual(codes(validateJob({ ...valid, urgency: "now", location: { latitude: 99, longitude: 0 } }, catalog)), [
      "urgency:invalid",
      "location:invalid",
    ]);
    const pic = { fileId: "f1", filePath: "/x.jpg" };
    assert.deepEqual(codes(validateJob({ ...valid, photos: [pic, pic] }, catalog)), ["photos:invalid"]);
    assert.deepEqual(codes(validateJob({ ...valid, photos: Array(6).fill(pic) }, catalog)), ["photos:too_many"]);
    assert.deepEqual(codes(validateJob([], catalog)), ["body:invalid_body"]);
  });
});
