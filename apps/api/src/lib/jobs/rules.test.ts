import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { acceptRefusal, cancelRefusal } from "./rules";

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
