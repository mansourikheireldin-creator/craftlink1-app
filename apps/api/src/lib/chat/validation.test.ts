import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateMessage } from "./validation";

describe("validateMessage", () => {
  it("accepts text (default kind), an ImageKit photo or a location pin", () => {
    assert.deepEqual(validateMessage({ body: "  مرحبا \r\n متى تأتي؟  " }), {
      ok: true,
      value: { kind: "text", body: "مرحبا \n متى تأتي؟" },
    });
    const image = { fileId: "f1", filePath: "/craftsmen/u1/a.jpg" };
    assert.deepEqual(validateMessage({ kind: "image", image }), { ok: true, value: { kind: "image", image } });
    assert.deepEqual(validateMessage({ kind: "location", latitude: 36.75, longitude: 3.47 }), {
      ok: true,
      value: { kind: "location", latitude: 36.75, longitude: 3.47 },
    });
  });

  it("rejects empty or long text, bad photos and pins, and unknown kinds", () => {
    const code = (b: unknown) => {
      const r = validateMessage(b);
      return r.ok ? "ok" : r.code;
    };
    assert.equal(code({ body: "   " }), "empty");
    assert.equal(code({ body: "ب".repeat(2001) }), "too_long");
    assert.equal(code({ kind: "image", image: { fileId: "bad id!", filePath: "x" } }), "invalid_image");
    assert.equal(code({ kind: "location", latitude: 91, longitude: 0 }), "invalid_location");
    assert.equal(code({ kind: "video" }), "invalid_kind");
    assert.equal(code("hi"), "invalid_body");
  });
});
