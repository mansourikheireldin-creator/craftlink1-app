import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  validateAreaHoursEdit,
  validateCraftsEdit,
  validateCraftsmanProfile,
  validateProfileEdit,
  type Catalog,
} from "./craftsman-validation";

const catalog: Catalog = {
  crafts: new Set(["plumber", "electrician", "painter", "other"]),
  communes: new Set(["boumerdes", "thenia", "dellys"]),
};
// Noon UTC on 15 June 2026 is 15 June in Algiers.
const NOW = new Date("2026-06-15T12:00:00Z");

const valid = {
  firstName: "كريم",
  lastName: "بن علي",
  birthDate: "1990-04-02",
  birthPlace: "Dellys",
  experienceYears: 8,
  qualification: "certificate",
  primaryCraft: "electrician",
  specialties: ["plumber"],
  otherCraftName: null,
  mainCommune: "boumerdes",
  servedCommunes: ["boumerdes", "thenia"],
  workingHours: [
    { weekday: 6, start: "08:00", end: "17:00" },
    { weekday: 0, start: "08:00", end: "12:30" },
  ],
  availableNow: true,
  bio: "  كهربائي منازل  ",
};

const run = (patch: Record<string, unknown>, now = NOW) =>
  validateCraftsmanProfile({ ...valid, ...patch }, catalog, now);
const codes = (r: ReturnType<typeof run>) => (r.ok ? [] : r.errors.map((e) => `${e.field}:${e.code}`));

describe("validateCraftsmanProfile", () => {
  it("accepts a complete adult profile and normalizes it", () => {
    const r = run({});
    assert.ok(r.ok);
    assert.equal(r.value.bio, "كهربائي منازل");
    assert.deepEqual(r.value.workingHours.map((h) => h.weekday), [0, 6]);
    assert.equal(r.value.otherCraftName, null);
  });

  it("requires 18 on the Algerian calendar day, birthday included", () => {
    assert.deepEqual(codes(run({ birthDate: "2008-06-16" })), ["birthDate:too_young"]);
    assert.ok(run({ birthDate: "2008-06-15" }).ok);
  });

  it("treats a 29 February birthday as reached on 1 March in non-leap years", () => {
    // Born 2008-02-29: 17 on 2026-02-28, 18 on 2026-03-01.
    assert.deepEqual(codes(run({ birthDate: "2008-02-29" }, new Date("2026-02-28T12:00:00Z"))), [
      "birthDate:too_young",
    ]);
    assert.ok(run({ birthDate: "2008-02-29" }, new Date("2026-03-01T12:00:00Z")).ok);
  });

  it("rejects future, impossible and missing birth dates", () => {
    assert.deepEqual(codes(run({ birthDate: "2030-01-01" })), ["birthDate:future"]);
    assert.deepEqual(codes(run({ birthDate: "2023-02-29" })), ["birthDate:invalid"]);
    assert.deepEqual(codes(run({ birthDate: undefined })), ["birthDate:required"]);
  });

  it("validates experience and qualification", () => {
    assert.deepEqual(codes(run({ experienceYears: -1 })), ["experienceYears:invalid"]);
    assert.deepEqual(codes(run({ experienceYears: 2.5 })), ["experienceYears:invalid"]);
    assert.deepEqual(codes(run({ experienceYears: 61 })), ["experienceYears:invalid"]);
    assert.deepEqual(codes(run({ qualification: "diploma" })), ["qualification:invalid"]);
    assert.ok(run({ experienceYears: 0, qualification: "experience_only" }).ok);
  });

  it("requires a known primary craft and drops it from the specialties", () => {
    assert.deepEqual(codes(run({ primaryCraft: "" })), ["primaryCraft:required"]);
    assert.deepEqual(codes(run({ primaryCraft: "astronaut" })), ["primaryCraft:not_found"]);
    assert.deepEqual(codes(run({ specialties: ["ghost"] })), ["specialties:not_found"]);
    const r = run({ specialties: ["electrician", "painter", "painter"] });
    assert.ok(r.ok);
    assert.deepEqual(r.value.specialties, ["painter"]);
  });

  it("needs a typed craft name exactly when 'other' is chosen", () => {
    assert.deepEqual(codes(run({ primaryCraft: "other" })), ["otherCraftName:required"]);
    assert.deepEqual(codes(run({ specialties: ["other"], otherCraftName: "  " })), ["otherCraftName:required"]);
    assert.deepEqual(codes(run({ primaryCraft: "other", otherCraftName: "x1" })), ["otherCraftName:invalid"]);
    const ok = run({ primaryCraft: "other", otherCraftName: "  صيانة   مسابح " });
    assert.ok(ok.ok);
    assert.equal(ok.value.otherCraftName, "صيانة مسابح");
    // Ignored (not stored) when "other" isn't selected.
    const ignored = run({ otherCraftName: "صيانة" });
    assert.ok(ignored.ok);
    assert.equal(ignored.value.otherCraftName, null);
  });

  it("always serves the main commune and rejects unknown ones", () => {
    const r = run({ mainCommune: "dellys", servedCommunes: ["thenia"] });
    assert.ok(r.ok);
    assert.deepEqual(r.value.servedCommunes, ["dellys", "thenia"]);
    const onlyMain = run({ servedCommunes: [] });
    assert.ok(onlyMain.ok);
    assert.deepEqual(onlyMain.value.servedCommunes, ["boumerdes"]);
    assert.deepEqual(codes(run({ mainCommune: "paris" })), ["mainCommune:not_found"]);
    assert.deepEqual(codes(run({ servedCommunes: ["paris"] })), ["servedCommunes:not_found"]);
  });

  it("requires at least one working day with an end after its start", () => {
    assert.deepEqual(codes(run({ workingHours: [] })), ["workingHours:invalid"]);
    assert.deepEqual(codes(run({ workingHours: undefined })), ["workingHours:required"]);
    assert.deepEqual(codes(run({ workingHours: [{ weekday: 1, start: "17:00", end: "08:00" }] })), [
      "workingHours:end_before_start",
    ]);
    assert.deepEqual(codes(run({ workingHours: [{ weekday: 1, start: "09:00", end: "09:00" }] })), [
      "workingHours:end_before_start",
    ]);
    assert.deepEqual(codes(run({ workingHours: [{ weekday: 7, start: "08:00", end: "17:00" }] })), [
      "workingHours:invalid",
    ]);
    assert.deepEqual(
      codes(run({ workingHours: [{ weekday: 1, start: "08:00", end: "17:00" }, { weekday: 1, start: "09:00", end: "10:00" }] })),
      ["workingHours:invalid"],
    );
    assert.deepEqual(codes(run({ workingHours: [{ weekday: 1, start: "8:00", end: "17:00" }] })), [
      "workingHours:invalid",
    ]);
  });

  it("keeps the bio optional and within 300 characters", () => {
    assert.ok(run({ bio: null }).ok);
    const empty = run({ bio: "   " });
    assert.ok(empty.ok);
    assert.equal(empty.value.bio, null);
    assert.ok(run({ bio: "ب".repeat(300) }).ok);
    assert.deepEqual(codes(run({ bio: "ب".repeat(301) })), ["bio:too_long"]);
  });

  it("keeps photos optional and accepts ImageKit references", () => {
    const none = run({});
    assert.ok(none.ok);
    assert.equal(none.value.photo, null);
    assert.deepEqual(none.value.portfolio, []);

    const photo = { fileId: "abc_123-XY", filePath: "/craftsmen/u1/me.jpg" };
    const portfolio = [1, 2, 3].map((n) => ({ fileId: `f${n}`, filePath: `/craftsmen/u1/w${n}.jpg` }));
    const r = run({ photo, portfolio });
    assert.ok(r.ok);
    assert.deepEqual(r.value.photo, photo);
    assert.deepEqual(r.value.portfolio, portfolio);
  });

  it("rejects malformed, repeated or too many photos", () => {
    assert.deepEqual(codes(run({ photo: "file:///me.jpg" })), ["photo:invalid"]);
    assert.deepEqual(codes(run({ photo: { fileId: "../x", filePath: "/a.jpg" } })), ["photo:invalid"]);
    assert.deepEqual(codes(run({ photo: { fileId: "ok", filePath: "no-slash.jpg" } })), ["photo:invalid"]);

    const pic = (n: number) => ({ fileId: `f${n}`, filePath: `/craftsmen/u1/${n}.jpg` });
    assert.deepEqual(codes(run({ portfolio: [1, 2, 3, 4, 5, 6, 7].map(pic) })), ["portfolio:too_many"]);
    assert.deepEqual(codes(run({ portfolio: [pic(1), pic(1)] })), ["portfolio:invalid"]);
    // The profile photo can't also be a portfolio photo.
    assert.deepEqual(codes(run({ photo: pic(1), portfolio: [pic(1)] })), ["portfolio:invalid"]);
    assert.deepEqual(codes(run({ portfolio: "nope" })), ["portfolio:invalid"]);
  });

  it("validates a profile edit: optional fields, same bio and photo rules", () => {
    const empty = validateProfileEdit({});
    assert.ok(empty.ok);
    assert.deepEqual(empty.value, { bio: null, photo: null, portfolio: [] });

    const photo = { fileId: "p1", filePath: "/craftsmen/u1/me.jpg" };
    const pics = [1, 2].map((n) => ({ fileId: `w${n}`, filePath: `/craftsmen/u1/w${n}.jpg` }));
    const full = validateProfileEdit({ bio: "  كهربائي \r\n منازل ", photo, portfolio: pics });
    assert.ok(full.ok);
    assert.equal(full.value.bio, "كهربائي \n منازل");
    assert.deepEqual(full.value.portfolio, pics);

    const bad = validateProfileEdit({ bio: "ب".repeat(301), photo: "x", portfolio: [photo] });
    assert.ok(!bad.ok);
    assert.deepEqual(bad.errors.map((e) => `${e.field}:${e.code}`), ["bio:too_long", "photo:invalid"]);
    assert.ok(!validateProfileEdit([]).ok);
  });

  it("validates a crafts edit with the onboarding rules", () => {
    const ok = validateCraftsEdit({ primaryCraft: "plumber", specialties: ["plumber", "painter"] }, catalog);
    assert.ok(ok.ok);
    assert.deepEqual(ok.value, { primaryCraft: "plumber", specialties: ["painter"], otherCraftName: null });

    const other = validateCraftsEdit({ primaryCraft: "electrician", specialties: ["other"], otherCraftName: " صيانة المسابح " }, catalog);
    assert.ok(other.ok && other.value.otherCraftName === "صيانة المسابح");

    const bad = validateCraftsEdit({ primaryCraft: "pilot", specialties: ["other"] }, catalog);
    assert.ok(!bad.ok);
    assert.deepEqual(bad.errors.map((e) => `${e.field}:${e.code}`), ["primaryCraft:not_found", "otherCraftName:required"]);
    assert.ok(!validateCraftsEdit(null, catalog).ok);
  });

  it("validates an area/hours edit with the onboarding rules", () => {
    const ok = validateAreaHoursEdit(
      { mainCommune: "dellys", servedCommunes: ["thenia"], workingHours: valid.workingHours },
      catalog,
    );
    assert.ok(ok.ok);
    // The main commune is added to the served list; days come back sorted.
    assert.deepEqual(ok.value.servedCommunes, ["dellys", "thenia"]);
    assert.deepEqual(ok.value.workingHours.map((h) => h.weekday), [0, 6]);

    const bad = validateAreaHoursEdit(
      { mainCommune: "nowhere", servedCommunes: ["thenia"], workingHours: [{ weekday: 1, start: "18:00", end: "09:00" }] },
      catalog,
    );
    assert.ok(!bad.ok);
    assert.deepEqual(bad.errors.map((e) => `${e.field}:${e.code}`), ["mainCommune:not_found", "workingHours:end_before_start"]);

    const empty = validateAreaHoursEdit({ mainCommune: "dellys", workingHours: [] }, catalog);
    assert.ok(!empty.ok);
    assert.deepEqual(empty.errors.map((e) => `${e.field}:${e.code}`), ["workingHours:invalid"]);
    assert.ok(!validateAreaHoursEdit("x", catalog).ok);
  });

  it("rejects a non-object body", () => {
    assert.deepEqual(codes(validateCraftsmanProfile([], catalog, NOW) as never), ["body:invalid_body"]);
    assert.deepEqual(codes(validateCraftsmanProfile(null, catalog, NOW) as never), ["body:invalid_body"]);
  });
});
