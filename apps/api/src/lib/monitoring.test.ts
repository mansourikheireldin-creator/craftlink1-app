import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { scrubEvent } from "./monitoring";

describe("scrubEvent", () => {
  it("removes bodies, cookies, query strings, auth headers and user details", () => {
    const event = scrubEvent({
      request: {
        url: "https://api.example/api/jobs?token=abc",
        data: { description: "my address" },
        cookies: { session: "x" },
        query_string: "token=abc",
        headers: { Authorization: "Bearer secret", "content-type": "application/json", Cookie: "s=1", "svix-signature": "v1,x" },
      },
      user: { id: "u1", email: "a@b.c", ip_address: "1.2.3.4" },
    });
    assert.equal(event.request?.url, "https://api.example/api/jobs");
    assert.equal(event.request?.data, undefined);
    assert.equal(event.request?.cookies, undefined);
    assert.equal(event.request?.query_string, undefined);
    assert.deepEqual(event.request?.headers, { "content-type": "application/json" });
    assert.deepEqual(event.user, { id: "u1" });
  });

  it("leaves events without request or user alone", () => {
    assert.deepEqual(scrubEvent({}), {});
  });
});
