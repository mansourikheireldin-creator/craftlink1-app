import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateReport } from "./safety";

const id = "0b5f2a7c-1d2e-4f3a-9b8c-7d6e5f4a3b2c";

describe("validateReport", () => {
  it("accepts a known target, a reason and optional details", () => {
    assert.deepEqual(validateReport({ targetType: "message", targetId: id, reason: "abuse", details: "  شتم  " }), {
      ok: true,
      value: { targetType: "message", targetId: id, reason: "abuse", details: "شتم" },
    });
    const r = validateReport({ targetType: "craftsman", targetId: id.toUpperCase(), reason: "fraud" });
    assert.ok(r.ok && r.value.details === null && r.value.targetId === id);
  });

  it("rejects unknown targets and reasons, bad ids and long details", () => {
    const code = (b: unknown) => {
      const r = validateReport(b);
      return r.ok ? "ok" : r.code;
    };
    assert.equal(code({ targetType: "planet", targetId: id, reason: "spam" }), "invalid_target");
    assert.equal(code({ targetType: "job", targetId: "42", reason: "spam" }), "invalid_target");
    assert.equal(code({ targetType: "job", targetId: id, reason: "boring" }), "invalid_reason");
    assert.equal(code({ targetType: "job", targetId: id, reason: "other", details: "ب".repeat(501) }), "details_too_long");
    assert.equal(code(null), "invalid_body");
  });
});
