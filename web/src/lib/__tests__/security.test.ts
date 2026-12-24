import { beforeAll, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";

beforeAll(() => {
  process.env.APP_URL = "https://officeguard.example.com";
  process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/og";
  process.env.JWT_ACCESS_SECRET = randomBytes(32).toString("base64");
  process.env.ENCRYPTION_KEY = randomBytes(32).toString("base64");
  process.env.HMAC_KEY = randomBytes(32).toString("base64");
});

describe("crypto & auth security", () => {
  it("encrypts and decrypts fields with AES-256-GCM", async () => {
    const { encryptField, decryptField } = await import("../crypto");
    const secret = "PK36MEZN0002123456789012";
    const enc = encryptField(secret);
    expect(enc).not.toContain(secret);
    expect(enc.startsWith("v1.")).toBe(true);
    expect(decryptField(enc)).toBe(secret);
  });

  it("produces domain-separated HMACs", async () => {
    const { hmac } = await import("../crypto");
    const a = hmac("official_account", "03001234567");
    const b = hmac("checker_ip", "03001234567");
    expect(a).not.toBe(b);
  });

  it("enforces password strength and hashes with Argon2id", async () => {
    const { validatePasswordStrength, hashPassword, verifyPassword } = await import("../auth");
    expect(validatePasswordStrength("short")).not.toBeNull();
    expect(validatePasswordStrength("StrongPass#2026!")).toBeNull();

    const hash = await hashPassword("StrongPass#2026!");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "StrongPass#2026!")).toBe(true);
    expect(await verifyPassword(hash, "WrongPass#2026!")).toBe(false);
  });

  it("enforces Super Admin companyId=null invariant on JWT verification", async () => {
    const { signAccessToken, verifyAccessToken } = await import("../auth");
    const validSuper = await signAccessToken({
      adminId: "11111111-1111-1111-1111-111111111111",
      companyId: null,
      role: "SUPER_ADMIN",
      email: "super@og.test",
      sessionId: "22222222-2222-2222-2222-222222222222",
    });
    expect(await verifyAccessToken(validSuper)).not.toBeNull();

    // Tampered/invalid claim: COMPANY_ADMIN without companyId must be rejected
    const invalidCompanyAdmin = await signAccessToken({
      adminId: "11111111-1111-1111-1111-111111111111",
      companyId: null,
      role: "COMPANY_ADMIN",
      email: "bad@og.test",
      sessionId: "22222222-2222-2222-2222-222222222222",
    });
    expect(await verifyAccessToken(invalidCompanyAdmin)).toBeNull();
  });
});
