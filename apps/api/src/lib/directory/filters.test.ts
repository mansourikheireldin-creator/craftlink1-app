import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_LIMIT, likePattern, parseDirectoryFilters } from "./filters";

const parse = (qs: string) => parseDirectoryFilters(new URLSearchParams(qs));
const codes = (r: ReturnType<typeof parse>) => (r.ok ? [] : r.errors.map((e) => `${e.field}:${e.code}`));

describe("parseDirectoryFilters", () => {
  it("defaults to everyone, first page", () => {
    const r = parse("");
    assert.ok(r.ok);
    assert.deepEqual(r.value, {
      craft: null,
      commune: null,
      availableNow: false,
      q: null,
      limit: DEFAULT_LIMIT,
      offset: 0,
    });
  });

  it("reads craft, commune, availability and paging", () => {
    const r = parse("craft=electrician&commune=boumerdes&available=1&limit=10&offset=20");
    assert.ok(r.ok);
    assert.equal(r.value.craft, "electrician");
    assert.equal(r.value.commune, "boumerdes");
    assert.equal(r.value.availableNow, true);
    assert.equal(r.value.limit, 10);
    assert.equal(r.value.offset, 20);
    assert.equal((parse("available=true") as { value: { availableNow: boolean } }).value.availableNow, true);
    assert.equal((parse("available=0") as { value: { availableNow: boolean } }).value.availableNow, false);
    // Real catalog slugs contain underscores.
    assert.equal((parse("craft=appliance_repair") as { value: { craft: string } }).value.craft, "appliance_repair");
  });

  it("rejects malformed slugs, flags and paging", () => {
    assert.deepEqual(codes(parse("craft=Electr%20ician")), ["craft:invalid"]);
    assert.deepEqual(codes(parse("commune=../x")), ["commune:invalid"]);
    assert.deepEqual(codes(parse("available=yes")), ["availableNow:invalid"]);
    assert.deepEqual(codes(parse("limit=0")), ["limit:invalid"]);
    assert.deepEqual(codes(parse("limit=51")), ["limit:invalid"]);
    assert.deepEqual(codes(parse("offset=-1")), ["offset:invalid"]);
    assert.deepEqual(codes(parse("offset=1.5")), ["offset:invalid"]);
  });

  it("cleans the search text and caps its length", () => {
    const r = parse(`q=${encodeURIComponent("  كهربائي \n منازل  ")}`);
    assert.ok(r.ok);
    assert.equal(r.value.q, "كهربائي منازل");
    assert.equal((parse("q=%20%20") as { value: { q: string | null } }).value.q, null);
    assert.ok(parse(`q=${"ب".repeat(50)}`).ok);
    assert.deepEqual(codes(parse(`q=${"ب".repeat(51)}`)), ["q:too_long"]);
  });
});

describe("likePattern", () => {
  it("wraps the text and escapes LIKE wildcards", () => {
    assert.equal(likePattern("plomb"), "%plomb%");
    assert.equal(likePattern("50%_off\\"), "%50\\%\\_off\\\\%");
  });
});
