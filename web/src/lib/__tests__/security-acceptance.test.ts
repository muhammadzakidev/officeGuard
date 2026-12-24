import { randomBytes } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";

beforeAll(() => {
  process.env.APP_URL = "https://officeguard.example.com";
  process.env.DATABASE_URL = "postgresql://user:pass@localhost:5432/og";
  process.env.JWT_ACCESS_SECRET = randomBytes(32).toString("base64");
  process.env.ENCRYPTION_KEY = randomBytes(32).toString("base64");
  process.env.HMAC_KEY = randomBytes(32).toString("base64");
});

describe("PRD 7.6 Security Acceptance Tests", () => {
  it("rejects expired JWT access tokens", async () => {
    const { verifyAccessToken } = await import("../auth");
    const secret = Buffer.from(process.env.JWT_ACCESS_SECRET!, "base64");
    const expired = await new SignJWT({
      sub: "11111111-1111-1111-1111-111111111111",
      cid: null,
      role: "SUPER_ADMIN",
      email: "a@b.com",
      sid: "22222222-2222-2222-2222-222222222222",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(secret);

    expect(await verifyAccessToken(expired)).toBeNull();
  });

  it("rejects non-image uploads via magic bytes check", async () => {
    const { isAllowedImageMagicBytes } = await import("../../worker/mask-image");
    // MZ header (Windows .exe disguised as .webp)
    expect(isAllowedImageMagicBytes(Buffer.from("MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00"))).toBe(false);
    // HTML script payload
    expect(isAllowedImageMagicBytes(Buffer.from("<html><script>alert(1)</script></html>"))).toBe(false);
    // Valid PNG magic bytes
    expect(isAllowedImageMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]))).toBe(true);
  });

  it("never includes full account numbers in alert emails", async () => {
    const { formatAlertEmailBody } = await import("../email");
    const { subject, text } = formatAlertEmailBody({
      laptopName: "Sales-01",
      detectedLast4: "4567",
      alertId: "alert-123",
      occurredAt: new Date("2026-12-21T00:00:00Z"),
      appUrl: "https://officeguard.app",
    });
    expect(subject).toContain("RED ALERT");
    expect(text).toContain("****4567");
    expect(text).toContain("https://officeguard.app/alerts?id=alert-123");
    expect(text).not.toContain("03001234567");
  });
});
