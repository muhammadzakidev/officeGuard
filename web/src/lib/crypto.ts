import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/** AES-256-GCM field encryption (PRD 7.4 #27). Format: v1.<iv>.<tag>.<ciphertext> (base64url) */
export function encryptField(plain: string): string {
  const key = Buffer.from(env().ENCRYPTION_KEY, "base64").subarray(0, 32);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64url"), tag.toString("base64url"), ct.toString("base64url")].join(".");
}

export function decryptField(payload: string): string {
  const [v, ivB, tagB, ctB] = payload.split(".");
  if (v !== "v1" || !ivB || !tagB || !ctB) throw new Error("Bad ciphertext");
  const key = Buffer.from(env().ENCRYPTION_KEY, "base64").subarray(0, 32);
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivB, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ctB, "base64url")), decipher.final()]).toString("utf8");
}

/** HMAC-SHA256 — account numbers ke liye (plain hash brute-force ho sakta hai). Scope se domain separation. */
export function hmac(scope: string, value: string): string {
  const key = Buffer.from(env().HMAC_KEY, "base64");
  return createHmac("sha256", key).update(`${scope}:${value}`).digest("base64url");
}

/** High-entropy random tokens (refresh, laptop, connect code) ke liye SHA-256 kaafi hai. */
export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("base64url");
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
