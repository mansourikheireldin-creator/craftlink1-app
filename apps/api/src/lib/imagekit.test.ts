import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { ApiError } from "./http";
import { createUploadAuth, signUpload, userFolder, verifyUserImage } from "./imagekit";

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

describe("verifyUserImage (ownership and private certificates)", () => {
  /** Answers ImageKit's file-details call with `details`. */
  function fakeImageKit(details: Record<string, unknown> | null, status = 200) {
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(details ? JSON.stringify(details) : "", { status })) as typeof fetch;
    return () => {
      globalThis.fetch = original;
    };
  }
  const code = async (p: Promise<unknown>) => {
    try {
      await p;
      return "ok";
    } catch (err) {
      return err instanceof ApiError ? err.code : "other";
    }
  };
  // An earlier test removes the ImageKit settings; put them back before each test here.
  beforeEach(() => {
    process.env.IMAGEKIT_PRIVATE_KEY = "private_test_key";
    process.env.IMAGEKIT_PUBLIC_KEY = "public_test_key";
    process.env.IMAGEKIT_URL_ENDPOINT = "https://ik.imagekit.io/test";
  });
  const image = { fileId: "f1", filePath: "ignored" };

  it("accepts the user's own image and returns ImageKit's path, not the client's", async () => {
    const restore = fakeImageKit({ fileType: "image", filePath: "/craftsmen/u1/a.jpg", isPrivateFile: false });
    try {
      assert.deepEqual(await verifyUserImage(image, "u1"), { fileId: "f1", filePath: "/craftsmen/u1/a.jpg" });
    } finally {
      restore();
    }
  });

  it("refuses a file in someone else's folder, a non-image, or an unknown file", async () => {
    let restore = fakeImageKit({ fileType: "image", filePath: "/craftsmen/u2/a.jpg" });
    assert.equal(await code(verifyUserImage(image, "u1")), "invalid_upload");
    restore();
    // "/craftsmen/u1" must not match "/craftsmen/u10/…".
    restore = fakeImageKit({ fileType: "image", filePath: "/craftsmen/u10/a.jpg" });
    assert.equal(await code(verifyUserImage(image, "u1")), "invalid_upload");
    restore();
    restore = fakeImageKit({ fileType: "non-image", filePath: "/craftsmen/u1/a.pdf" });
    assert.equal(await code(verifyUserImage(image, "u1")), "invalid_upload");
    restore();
    restore = fakeImageKit(null, 404);
    assert.equal(await code(verifyUserImage(image, "u1")), "invalid_upload");
    restore();
  });

  it("requires certificates to be private files", async () => {
    let restore = fakeImageKit({ fileType: "image", filePath: "/craftsmen/u1/cert.jpg", isPrivateFile: false });
    assert.equal(await code(verifyUserImage(image, "u1", { private: true })), "not_private");
    restore();
    restore = fakeImageKit({ fileType: "image", filePath: "/craftsmen/u1/cert.jpg", isPrivateFile: true });
    assert.equal(await code(verifyUserImage(image, "u1", { private: true })), "ok");
    restore();
  });
});
