import { describe, expect, it } from "vitest";
import {
  findAccounts,
  findSensitive,
  last4,
  luhnValid,
  maskSensitiveText,
  normalizeAccount,
} from "../detect";

describe("account normalization & detection", () => {
  it("normalizes Pakistani mobile formats consistently", () => {
    expect(normalizeAccount("+92 300-1234567")).toBe("03001234567");
    expect(normalizeAccount("00923001234567")).toBe("03001234567");
    expect(normalizeAccount("0300 123 4567")).toBe("03001234567");
    expect(last4("03001234567")).toBe("4567");
  });

  it("normalizes IBANs", () => {
    expect(normalizeAccount("pk36 mezn 0002 1234 5678 9012")).toBe("PK36MEZN0002123456789012");
  });

  it("validates Luhn card numbers and masks them completely", () => {
    expect(luhnValid("4532015112830366")).toBe(true);
    expect(luhnValid("4532015112830367")).toBe(false);

    const text = "Customer paid with card 4532-0151-1283-0366 and OTP 482910";
    const sensitive = findSensitive(text);
    expect(sensitive.some((s) => s.kind === "CARD")).toBe(true);
    expect(sensitive.some((s) => s.kind === "OTP")).toBe(true);

    const masked = maskSensitiveText(text);
    expect(masked).not.toContain("4532");
    expect(masked).not.toContain("482910");
    expect(masked).toContain("****0366");
  });

  it("masks CNIC and does not confuse card numbers with bank accounts", () => {
    const text = "CNIC 35202-1234567-1 and card 4532015112830366, send to JazzCash 0300-9876543";
    const accounts = findAccounts(text);
    expect(accounts.map((a) => a.kind)).toEqual(["PK_MOBILE_WALLET"]);

    const masked = maskSensitiveText(text);
    expect(masked).not.toContain("35202");
    expect(masked).not.toContain("4532");
  });
});
