/**
 * Account number normalization + detection patterns (PRD 3.1, 3.5, 5).
 * Pure functions — server aur worker dono use karte hain. Koi secret yahan nahi.
 */

/** Spaces, dashes, dots hata kar; Pakistani mobile ko 03XXXXXXXXX shakal mein. IBAN uppercase. */
export function normalizeAccount(raw: string): string {
  let s = raw.normalize("NFKC").toUpperCase().replace(/[\s\-._/()]/g, "");
  // +923001234567 / 00923001234567 / 923001234567 -> 03001234567
  const pkMobile = s.match(/^(?:\+|00)?92(3\d{9})$/);
  if (pkMobile) s = `0${pkMobile[1]}`;
  if (s.startsWith("+")) s = s.slice(1);
  return s;
}

export function last4(normalized: string): string {
  return normalized.slice(-4).padStart(4, "*");
}

export type SensitiveKind = "CARD" | "CNIC" | "OTP";
export type AccountKind = "IBAN" | "PK_MOBILE_WALLET" | "BANK_ACCOUNT" | "US_PHONE";

export interface Match<K extends string> {
  kind: K;
  raw: string;
  index: number;
  confidence: number;
}

/** Luhn check — card number pehchan. */
export function luhnValid(digits: string): boolean {
  let sum = 0;
  let dbl = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = digits.charCodeAt(i) - 48;
    if (d < 0 || d > 9) return false;
    if (dbl) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    dbl = !dbl;
  }
  return sum % 10 === 0;
}

const CARD_RE = /\b(?:\d[ -]?){13,19}\b/g;
const CNIC_RE = /\b\d{5}-\d{7}-\d\b/g;
// Strict OTP match: sirf "otp", "one-time password", ya "verification code" ke saath 4-8 digits
const OTP_RE = /\b(?:otp|one[- ]?time(?: pass(?:word|code))?|verification code)\D{0,12}(\d{4,8})\b/gi;

/** Card/CNIC/OTP — ye kabhi store nahi hote, sirf mask. */
export function findSensitive(text: string): Match<SensitiveKind>[] {
  const out: Match<SensitiveKind>[] = [];
  for (const m of text.matchAll(CARD_RE)) {
    const digits = m[0].replace(/\D/g, "");
    if (digits.length >= 13 && digits.length <= 19 && luhnValid(digits)) {
      out.push({ kind: "CARD", raw: m[0], index: m.index ?? 0, confidence: 0.95 });
    }
  }
  for (const m of text.matchAll(CNIC_RE)) {
    const hasDashes = m[0].includes("-");
    out.push({ kind: "CNIC", raw: m[0], index: m.index ?? 0, confidence: hasDashes ? 0.95 : 0.6 });
  }
  for (const m of text.matchAll(OTP_RE)) {
    const code = m[1] ?? "";
    const idx = (m.index ?? 0) + m[0].lastIndexOf(code);
    out.push({ kind: "OTP", raw: code, index: idx, confidence: 0.8 });
  }
  return out;
}

const IBAN_RE = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?\b/g;
const PK_MOBILE_RE = /(?:\+92|0092|92|0)[\s-]?3\d{2}[\s-]?\d{7}\b/g;
const BANK_ACCT_RE = /\b\d(?:[\s-]?\d){11,17}\b/g;
const US_PHONE_RE = /(?:\+1[\s-]?)?\(?\b[2-9]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g;
const BANK_CONTEXT_RE = /\b(?:acc(?:ount)?|a\/c|bank|iban|transfer|send|pay|jazzcash|easypaisa|raast|meezan|hbl|ubl|mcb|alfalah|nayapay|sadapay)\b/i;

/** ISO 13616 mod-97 checksum — eliminates fake IBANs (UUIDs, timestamps, random text). */
function ibanMod97Valid(iban: string): boolean {
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (let i = 0; i < rearranged.length; i++) {
    const code = rearranged.charCodeAt(i);
    const chunk = code >= 65 && code <= 90 ? String(code - 55) : rearranged[i];
    for (let j = 0; j < chunk.length; j++) {
      remainder = (remainder * 10 + (chunk.charCodeAt(j) - 48)) % 97;
    }
  }
  return remainder === 1;
}

/** Payment account jaise numbers. Card/CNIC jo pehle mil chuke unhein account nahi samjha jata. */
export function findAccounts(text: string): Match<AccountKind>[] {
  const upper = text.toUpperCase();
  const sensitiveSpans = findSensitive(text).map((s) => [s.index, s.index + s.raw.length] as const);
  const overlaps = (i: number, len: number) =>
    sensitiveSpans.some(([a, b]) => i < b && i + len > a);

  const out: Match<AccountKind>[] = [];
  const taken: Array<readonly [number, number]> = [];
  const push = (kind: AccountKind, raw: string, index: number, confidence: number) => {
    if (overlaps(index, raw.length)) return;
    if (taken.some(([a, b]) => index < b && index + raw.length > a)) return;
    taken.push([index, index + raw.length]);
    out.push({ kind, raw, index, confidence });
  };

  for (const m of upper.matchAll(IBAN_RE)) {
    const n = normalizeAccount(m[0]);
    const digitCount = (n.match(/\d/g) ?? []).length;
    if (n.length >= 15 && n.length <= 34 && digitCount >= 10 && ibanMod97Valid(n)) {
      push("IBAN", m[0], m.index ?? 0, n.startsWith("PK") && n.length === 24 ? 0.95 : 0.85);
    }
  }
  for (const m of text.matchAll(PK_MOBILE_RE)) push("PK_MOBILE_WALLET", m[0], m.index ?? 0, 0.85);
  for (const m of text.matchAll(US_PHONE_RE)) {
    const digits = m[0].replace(/\D/g, "");
    if (digits.length === 10 || (digits.length === 11 && digits.startsWith("1"))) push("US_PHONE", m[0], m.index ?? 0, 0.5);
  }
  for (const m of text.matchAll(BANK_ACCT_RE)) {
    const idx = m.index ?? 0;
    const digits = m[0].replace(/\D/g, "");
    // Ignore 13-digit Unix millisecond timestamps (e.g. 1798098479350)
    if (/^1[6-9]\d{11}$/.test(digits)) continue;
    // Ignore if part of a UUID or hex string nearby
    const nearby = text.slice(Math.max(0, idx - 30), idx + m[0].length + 30);
    if (/[a-f0-9]{8}-[a-f0-9]{4}/i.test(nearby)) continue;
    if (digits.length >= 12 && digits.length <= 18 && BANK_CONTEXT_RE.test(nearby)) {
      push("BANK_ACCOUNT", m[0], idx, digits.length >= 14 ? 0.85 : 0.7);
    }
  }
  return out;
}

/** Text mein sensitive cheezein mask — sirf aakhri 4 bachte hain. */
export function maskSensitiveText(text: string): string {
  const spans = findSensitive(text).sort((a, b) => b.index - a.index);
  let out = text;
  for (const s of spans) {
    const keep = s.kind === "OTP" ? "" : s.raw.replace(/\D/g, "").slice(-4);
    const replacement = `[${s.kind}${keep ? ` ****${keep}` : ""}]`;
    out = out.slice(0, s.index) + replacement + out.slice(s.index + s.raw.length);
  }
  return out;
}
