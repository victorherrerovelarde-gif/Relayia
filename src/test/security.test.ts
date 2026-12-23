import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword, encryptSecret, decryptSecret } from "../security.js";

test("password hashes verify without storing plaintext", () => {
  const password = "a-long-example-password";
  const hash = hashPassword(password);
  assert.equal(hash.includes(password), false);
  assert.equal(verifyPassword(password, hash), true);
  assert.equal(verifyPassword("different-password", hash), false);
});

test("credential vault encrypts and decrypts with a 32-byte master key", () => {
  const previous = process.env.RELAYAI_MASTER_KEY;
  process.env.RELAYAI_MASTER_KEY = Buffer.alloc(32, 7).toString("base64");
  try {
    const secret = "provider-secret-value";
    const encrypted = encryptSecret(secret);
    assert.notEqual(encrypted, secret);
    assert.equal(decryptSecret(encrypted), secret);
  } finally {
    if (previous === undefined) delete process.env.RELAYAI_MASTER_KEY;
    else process.env.RELAYAI_MASTER_KEY = previous;
  }
});

test("credential vault rejects a missing encryption key", () => {
  const previous = process.env.RELAYAI_MASTER_KEY;
  delete process.env.RELAYAI_MASTER_KEY;
  try {
    assert.throws(() => encryptSecret("secret"), /RELAYAI_MASTER_KEY is required/);
  } finally {
    if (previous !== undefined) process.env.RELAYAI_MASTER_KEY = previous;
  }
});
