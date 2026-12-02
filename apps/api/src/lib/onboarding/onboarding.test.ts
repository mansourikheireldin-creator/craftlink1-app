import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ageOn, parseIsoDate, todayIn } from "./age";
import { normalizeAlgerianPhone, validateClientProfile, validateClientProfileEdit } from "./validation";

const d = (s: string) => parseIsoDate(s)!;

describe("ageOn", () => {
  it("does not count a birthday that hasn't happened yet this year", () => {
    assert.equal(ageOn(d("2010-06-15"), d("2025-06-14")), 14);
    assert.equal(ageOn(d("2010-06-15"), d("2025-06-15")), 15);
    assert.equal(ageOn(d("2010-06-15"), d("2025-12-31")), 15);
    assert.equal(ageOn(d("2010-12-31"), d("2025-01-01")), 14);
  });

  it("treats 29 February birthdays as reached on 1 March in non-leap years", () => {
    assert.equal(ageOn(d("2008-02-29"), d("2026-02-28")), 17);
    assert.equal(ageOn(d("2008-02-29"), d("2026-03-01")), 18);
    assert.equal(ageOn(d("2008-02-29"), d("2024-02-29")), 16);
  });
});

describe("parseIsoDate", () => {
  it("rejects impossible or malformed dates", () => {
    assert.equal(parseIsoDate("2023-02-29"), null);
    assert.equal(parseIsoDate("2010-13-01"), null);
    assert.equal(parseIsoDate("15/06/2010"), null);
    assert.deepEqual(parseIsoDate("2024-02-29"), { year: 2024, month: 2, day: 29 });
  });
});

describe("todayIn", () => {
  it("uses the Algerian calendar day, not UTC", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Algiers (UTC+1).
    assert.deepEqual(todayIn("Africa/Algiers", new Date("2025-12-31T23:30:00Z")), {
      year: 2026,
      month: 1,
      day: 1,
    });
  });
});

describe("validateClientProfile", () => {
  const now = new Date("2026-11-22T10:00:00Z");
  const base = { firstName: " محمد ", lastName: "بن  علي", publicPhone: null, showPublicPhone: false };

  it("edits keep the saved birth date, whatever the body sends", () => {
    const r = validateClientProfileEdit(
      { ...base, birthDate: "2020-01-01", publicPhone: "0550 12 34 56", showPublicPhone: true },
      "1995-05-05",
      now,
    );
    assert.ok(r.ok);
    assert.equal(r.value.birthDate, "1995-05-05");
    assert.equal(r.value.publicPhone, "+213550123456");
    assert.equal(r.value.showPublicPhone, true);
    // Removing the number also hides it.
    const cleared = validateClientProfileEdit({ ...base, showPublicPhone: true }, "1995-05-05", now);
    assert.ok(cleared.ok && cleared.value.showPublicPhone === false);
    assert.ok(!validateClientProfileEdit({ ...base, firstName: "" }, "1995-05-05", now).ok);
    assert.ok(!validateClientProfileEdit([], "1995-05-05", now).ok);
  });

  it("blocks under-15s, including the day before the 15th birthday", () => {
    const r = validateClientProfile({ ...base, birthDate: "2011-11-23" }, now);
    assert.equal(r.ok, false);
    assert.ok(!r.ok && r.errors.some((e) => e.code === "too_young"));
  });

  it("accepts a 15 year old on their birthday and reports the age", () => {
    const r = validateClientProfile({ ...base, birthDate: "2011-11-22" }, now);
    assert.ok(r.ok);
    assert.equal(r.ok && r.age, 15);
    assert.equal(r.ok && r.value.firstName, "محمد");
    assert.equal(r.ok && r.value.lastName, "بن علي");
  });

  it("accepts adults", () => {
    const r = validateClientProfile({ ...base, birthDate: "2008-11-22" }, now);
    assert.equal(r.ok && r.age, 18);
  });

  it("rejects future dates and malformed names", () => {
    const future = validateClientProfile({ ...base, birthDate: "2027-01-01" }, now);
    assert.ok(!future.ok && future.errors.some((e) => e.code === "future"));
    const badName = validateClientProfile({ ...base, firstName: "<script>", birthDate: "2000-01-01" }, now);
    assert.ok(!badName.ok && badName.errors.some((e) => e.field === "firstName"));
  });

  it("never shows a phone that wasn't given, and only shows one when opted in", () => {
    const noPhone = validateClientProfile({ ...base, birthDate: "2000-01-01", showPublicPhone: true }, now);
    assert.ok(noPhone.ok && noPhone.value.showPublicPhone === false);
    const hidden = validateClientProfile({ ...base, birthDate: "2000-01-01", publicPhone: "0555 12 34 56" }, now);
    assert.ok(hidden.ok && hidden.value.publicPhone === "+213555123456" && !hidden.value.showPublicPhone);
    const shown = validateClientProfile(
      { ...base, birthDate: "2000-01-01", publicPhone: "555123456", showPublicPhone: true },
      now,
    );
    assert.ok(shown.ok && shown.value.showPublicPhone === true);
  });
});

describe("normalizeAlgerianPhone", () => {
  it("normalizes common formats and rejects others", () => {
    assert.equal(normalizeAlgerianPhone("+213 555 12 34 56"), "+213555123456");
    assert.equal(normalizeAlgerianPhone("00213661234567"), "+213661234567");
    assert.equal(normalizeAlgerianPhone("024 81 23 45"), "+21324812345");
    assert.equal(normalizeAlgerianPhone("12345"), null);
    assert.equal(normalizeAlgerianPhone("0955123456"), null);
  });
});
