import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const KEY_LENGTH = 64;

export function randomToken(bytes = 32) {
  return randomBytes(bytes).toString("base64url");
}

export function randomCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function digest(value, secret) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

export function hashToken(value) {
  return createHash("sha256").update(value).digest("hex");
}

export async function hashSecret(value) {
  const salt = randomBytes(16);
  const derived = await scrypt(value, salt, KEY_LENGTH, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${salt.toString("base64url")}$${Buffer.from(derived).toString("base64url")}`;
}

export async function verifySecret(value, encoded) {
  if (typeof encoded !== "string") return false;
  const [algorithm, cost, saltText, hashText] = encoded.split("$");
  if (algorithm !== "scrypt" || cost !== "16384" || !saltText || !hashText) return false;
  try {
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(hashText, "base64url");
    const actual = Buffer.from(
      await scrypt(value, salt, expected.length, { N: 16384, r: 8, p: 1 }),
    );
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

export function parseCookies(header = "") {
  const cookies = {};
  for (const part of header.split(";")) {
    const [name, ...values] = part.trim().split("=");
    if (!name || values.length === 0) continue;
    try {
      cookies[name] = decodeURIComponent(values.join("="));
    } catch {
      continue;
    }
  }
  return cookies;
}

export function cookie(name, value, { maxAge, secure = true, clear = false } = {}) {
  const attrs = [
    `${name}=${clear ? "" : encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
  ];
  if (secure) attrs.push("Secure");
  attrs.push(`Max-Age=${clear ? 0 : maxAge}`);
  return attrs.join("; ");
}
