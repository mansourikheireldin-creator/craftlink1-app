import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createUploadAuth, signUpload, userFolder } from "./imagekit";

describe("signUpload", () => {
  it("is HMAC-SHA1 of token + expire with the private key, in hex", () => {
    assert.equal(signUpload("private_test_key", "tok-1", 1800000000), "49204a9fa8f3661fac42c623494ab8461a365bf7");
  });
});

describe("createUploadAuth", () => {
  it("returns one unique token per upload, valid for 30 minutes", () => {
    process.env.IMAGEKIT_PRIVATE_KEY = "private_test_key";
    process.env.IMAGEKIT_PUBLIC_KEY = "public_test_key";
    process.env.IMAGEKIT_URL_ENDPOINT = "https://ik.imagekit.io/test";
    const now = Date.UTC(2026, 10, 29, 12, 0, 0);

    const auth = createUploadAuth(3, now);
    assert.equal(auth.publicKey, "public_test_key");
    assert.equal(auth.uploads.length, 3);
    assert.equal(new Set(auth.uploads.map((u) => u.token)).size, 3);
    for (const u of auth.uploads) {
      assert.equal(u.expire, now / 1000 + 30 * 60);
      assert.equal(u.signature, signUpload("private_test_key", u.token, u.expire));
    }
  });

  it("refuses to sign when ImageKit isn't configured", () => {
    delete process.env.IMAGEKIT_PRIVATE_KEY;
    assert.throws(() => createUploadAuth(1), { code: "uploads_unavailable" });
  });
});

describe("userFolder", () => {
  it("gives every user their own folder", () => {
    assert.equal(userFolder("abc"), "/craftsmen/abc");
  });
});
