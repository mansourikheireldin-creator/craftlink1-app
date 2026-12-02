import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { acceptRefusal, cancelRefusal, doneAction, reviewRefusal, validateReview } from "./rules";

describe("marking work done and reviewing (Phase 8)", () => {
  const accepted = { status: "accepted" as const, doneRequestedBy: null, completedAt: null };

  it("needs one side to ask and the other to confirm", () => {
    assert.equal(doneAction(accepted, "craftsman"), "request");
    const asked = { ...accepted, doneRequestedBy: "craftsman" as const };
    assert.equal(doneAction(asked, "craftsman"), "waiting");
    assert.equal(doneAction(asked, "client"), "confirm");
    assert.deepEqual(doneAction({ ...asked, completedAt: new Date() }, "client"), { refusal: "already_completed" });
    assert.deepEqual(doneAction({ ...accepted, status: "pending" }, "client"), { refusal: "offer_not_accepted" });
  });

  it("allows one review per completed offer", () => {
    const done = { ...accepted, doneRequestedBy: "client" as const, completedAt: new Date() };
    assert.equal(reviewRefusal(done, false), null);
    assert.equal(reviewRefusal(done, true), "already_reviewed");
    assert.equal(reviewRefusal(accepted, false), "not_completed");
  });

  it("validates 1–5 whole stars and an optional comment", () => {
    assert.deepEqual(validateReview({ rating: 5, comment: "  عمل ممتاز  " }), { ok: true, value: { rating: 5, comment: "عمل ممتاز" } });
    assert.deepEqual(validateReview({ rating: 3, comment: "   " }), { ok: true, value: { rating: 3, comment: null } });
    assert.deepEqual(validateReview({ rating: 0 }), { ok: false, code: "invalid_rating" });
    assert.deepEqual(validateReview({ rating: 4.5 }), { ok: false, code: "invalid_rating" });
    assert.deepEqual(validateReview({ rating: 4, comment: "ب".repeat(1001) }), { ok: false, code: "comment_too_long" });
  });
});

describe("job and offer state machine", () => {
  it("accepts a pending offer on an open or in-progress job only", () => {
    assert.equal(acceptRefusal({ status: "open" }, { status: "pending" }), null);
    assert.equal(acceptRefusal({ status: "in_progress" }, { status: "pending" }), null);
    assert.equal(acceptRefusal({ status: "cancelled" }, { status: "pending" }), "job_not_active");
    assert.equal(acceptRefusal({ status: "completed" }, { status: "pending" }), "job_not_active");
    assert.equal(acceptRefusal({ status: "open" }, { status: "withdrawn" }), "offer_not_pending");
    assert.equal(acceptRefusal({ status: "open" }, { status: "accepted" }), "offer_not_pending");
  });

  it("cancels only active jobs", () => {
    assert.equal(cancelRefusal({ status: "open" }), null);
    assert.equal(cancelRefusal({ status: "in_progress" }), null);
    assert.equal(cancelRefusal({ status: "cancelled" }), "job_not_active");
    assert.equal(cancelRefusal({ status: "completed" }), "job_not_active");
  });
});
