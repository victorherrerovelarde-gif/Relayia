import {
  createHash, createCipheriv, createDecipheriv, randomBytes, scryptSync, timingSafeEqual
} from "node:crypto";

const SESSION_DAYS = 14;
const KEY_BYTES = 32;

function masterKey(): Buffer {
  const raw = process.env.RELAYAI_MASTER_KEY?.trim();
  if (!raw) throw new Error("RELAYAI_MASTER_KEY is required. Generate one with: openssl rand -base64 32");
  const key = Buffer.from(raw, "base64");
  if (key.length !== KEY_BYTES) throw new Error("RELAYAI_MASTER_KEY must be a base64-encoded 32-byte key");
  return key;
}

export function hashPassword(password: string): string {
  if (password.length < 12 || password.length > 200) throw new Error("Password must contain 12–200 characters");
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, 64);
  return `${salt.toString("base64")}.${derived.toString("base64")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [saltText, hashText] = stored.split(".");
  if (!saltText || !hashText) return false;
  try {
    const salt = Buffer.from(saltText, "base64");
    const expected = Buffer.from(hashText, "base64");
    const actual = scryptSync(password, salt, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch { return false; }
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function sessionExpiry(): number {
  return Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000;
}

export function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map(part => part.toString("base64")).join(".");
}

export function decryptSecret(payload: string): string {
  const [ivText, tagText, encryptedText] = payload.split(".");
  if (!ivText || !tagText || !encryptedText) throw new Error("Invalid encrypted credential");
  const decipher = createDecipheriv("aes-256-gcm", masterKey(), Buffer.from(ivText, "base64"));
  decipher.setAuthTag(Buffer.from(tagText, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(encryptedText, "base64")), decipher.final()]).toString("utf8");
}

export const SESSION_COOKIE = "relayai_session";
export const sessionCookie = (token: string, maxAgeSeconds = SESSION_DAYS * 86400) =>
  `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSeconds}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
export const clearSessionCookie = () => sessionCookie("", 0);
