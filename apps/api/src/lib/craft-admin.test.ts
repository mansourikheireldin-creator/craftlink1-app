import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeOtherName, planOtherConversion, readCraftFields, slugFor } from "./craft-admin";

function form(values: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

const VALID = { nameAr: "  تنظيف   المسابح ", nameFr: "Nettoyage de piscines", nameEn: "Pool cleaning", sortOrder: "12", icon: "water_drop" };

describe("readCraftFields", () => {
  it("trims and collapses spaces, parses the order and icon", () => {
    const r = readCraftFields(form(VALID));
    assert.deepEqual(r, {
      ok: true,
      value: { nameAr: "تنظيف المسابح", nameFr: "Nettoyage de piscines", nameEn: "Pool cleaning", sortOrder: 12, icon: "water_drop" },
    });
  });

  it("treats an empty icon as none", () => {
    const r = readCraftFields(form({ ...VALID, icon: "" }));
    assert.equal(r.ok && r.value.icon, null);
  });

  it("refuses missing names, a bad order or an unknown icon", () => {
    assert.equal(readCraftFields(form({ ...VALID, nameFr: " " })).ok, false);
    assert.equal(readCraftFields(form({ ...VALID, sortOrder: "-1" })).ok, false);
    assert.equal(readCraftFields(form({ ...VALID, sortOrder: "2.5" })).ok, false);
    assert.equal(readCraftFields(form({ ...VALID, icon: "rocket" })).ok, false);
    assert.equal(readCraftFields(form({ ...VALID, icon: "toString" })).ok, false);
    assert.equal(readCraftFields(form({ ...VALID, nameEn: "x".repeat(61) })).ok, false);
  });
});

describe("slugFor", () => {
  it("makes a snake_case ASCII slug", () => {
    assert.equal(slugFor("Pool cleaning", new Set()), "pool_cleaning");
    assert.equal(slugFor("  Électricité / Auto ", new Set()), "electricite_auto");
  });

  it("adds a number when the slug is taken", () => {
    assert.equal(slugFor("Plumber", new Set(["plumber", "plumber_2"])), "plumber_3");
  });

  it("falls back when nothing ASCII is left", () => {
    assert.equal(slugFor("نجار", new Set()), "craft");
  });
});

describe("normalizeOtherName", () => {
  it("groups spelling variants together", () => {
    assert.equal(normalizeOtherName(" تركيب  الألمنيوم "), normalizeOtherName("تركيب الالمنيوم"));
    assert.equal(normalizeOtherName("صيانة المسبحة"), normalizeOtherName("صيانة المسبحه"));
    assert.equal(normalizeOtherName("Pool  Cleaning"), "pool cleaning");
  });
});

describe("planOtherConversion", () => {
  it("moves, drops or promotes depending on what the craftsman already has", () => {
    const plan = planOtherConversion([
      { profileId: "a", isPrimary: true, hasTarget: false },
      { profileId: "b", isPrimary: false, hasTarget: true },
      { profileId: "c", isPrimary: true, hasTarget: true },
    ]);
    assert.deepEqual(plan, { move: ["a"], drop: ["b", "c"], promote: ["c"] });
  });
});
