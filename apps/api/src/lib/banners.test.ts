import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  algiersDayEnd,
  algiersDayStart,
  BANNER_MAX_BYTES,
  bannerFileProblem,
  bannerLanguagesFor,
  bannerStatus,
  isValidBannerLink,
  readBannerFields,
  toAlgiersDate,
} from "./banners";

function form(values: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

describe("isValidBannerLink", () => {
  it("accepts https URLs and in-app paths", () => {
    assert.equal(isValidBannerLink("https://example.com/promo"), true);
    assert.equal(isValidBannerLink("/search?craft=plumber"), true);
  });

  it("refuses http, other schemes, protocol-relative links and spaces", () => {
    assert.equal(isValidBannerLink("http://example.com"), false);
    assert.equal(isValidBannerLink("javascript:alert(1)"), false);
    assert.equal(isValidBannerLink("//evil.example"), false);
    assert.equal(isValidBannerLink("/search ?x"), false);
    assert.equal(isValidBannerLink(`https://x.com/${"a".repeat(600)}`), false);
  });
});

describe("Algeria dates", () => {
  it("uses UTC+1 for day boundaries", () => {
    assert.equal(algiersDayStart("2026-12-10").toISOString(), "2026-12-09T23:00:00.000Z");
    assert.equal(algiersDayEnd("2026-12-10").toISOString(), "2026-12-10T22:59:59.999Z");
  });

  it("formats a moment as the Algerian calendar day", () => {
    assert.equal(toAlgiersDate(new Date("2026-12-09T23:30:00Z")), "2026-12-10");
  });
});

describe("readBannerFields", () => {
  it("reads a full form", () => {
    const r = readBannerFields(form({ linkUrl: "/search?craft=plumber", language: "ar", startsAt: "2026-12-10", endsAt: "2026-12-20", sortOrder: "2" }));
    assert.ok(r.ok);
    assert.equal(r.value.linkUrl, "/search?craft=plumber");
    assert.equal(r.value.language, "ar");
    assert.equal(r.value.endsAt?.toISOString(), "2026-12-20T22:59:59.999Z");
    assert.equal(r.value.sortOrder, 2);
  });

  it("defaults to all languages, no link and no end", () => {
    const r = readBannerFields(form({ startsAt: "2026-12-10" }));
    assert.ok(r.ok);
    assert.deepEqual([r.value.linkUrl, r.value.language, r.value.endsAt, r.value.sortOrder], [null, "all", null, 0]);
  });

  it("refuses a bad link, language, missing start or an end before the start", () => {
    assert.equal(readBannerFields(form({ startsAt: "2026-12-10", linkUrl: "http://x.com" })).ok, false);
    assert.equal(readBannerFields(form({ startsAt: "2026-12-10", language: "de" })).ok, false);
    assert.equal(readBannerFields(form({})).ok, false);
    assert.equal(readBannerFields(form({ startsAt: "2026-12-10", endsAt: "2026-12-09" })).ok, false);
  });

  it("allows a one-day banner", () => {
    assert.equal(readBannerFields(form({ startsAt: "2026-12-10", endsAt: "2026-12-10" })).ok, true);
  });
});

describe("bannerFileProblem", () => {
  it("accepts a small JPG and refuses other files", () => {
    assert.equal(bannerFileProblem(new File(["x"], "a.jpg", { type: "image/jpeg" })), null);
    assert.notEqual(bannerFileProblem(new File([], "a.jpg", { type: "image/jpeg" })), null);
    assert.notEqual(bannerFileProblem(new File(["x"], "a.gif", { type: "image/gif" })), null);
    assert.notEqual(bannerFileProblem(new File([new Uint8Array(BANNER_MAX_BYTES + 1)], "a.png", { type: "image/png" })), null);
    assert.notEqual(bannerFileProblem("not a file"), null);
  });
});

describe("bannerStatus", () => {
  const now = new Date("2026-12-15T12:00:00Z");
  const start = new Date("2026-12-10T00:00:00Z");
  it("tells hidden, scheduled, live and ended apart", () => {
    assert.equal(bannerStatus({ active: false, startsAt: start, endsAt: null }, now), "hidden");
    assert.equal(bannerStatus({ active: true, startsAt: new Date("2026-12-20T00:00:00Z"), endsAt: null }, now), "scheduled");
    assert.equal(bannerStatus({ active: true, startsAt: start, endsAt: null }, now), "live");
    assert.equal(bannerStatus({ active: true, startsAt: start, endsAt: new Date("2026-12-14T00:00:00Z") }, now), "ended");
  });
});

describe("bannerLanguagesFor", () => {
  it("matches the request language plus all, defaulting to Arabic", () => {
    assert.deepEqual(bannerLanguagesFor("fr"), ["all", "fr"]);
    assert.deepEqual(bannerLanguagesFor(null), ["all", "ar"]);
    assert.deepEqual(bannerLanguagesFor("xx"), ["all", "ar"]);
  });
});
