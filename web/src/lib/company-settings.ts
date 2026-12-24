import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

export interface CompanySettings {
  screenshotIntervalSec: number;
  retentionDays: number;
  alertEmails: string[];
  paymentDomains: string[];
  triggerApps: string[];
}

export const DEFAULT_COMPANY_SETTINGS: CompanySettings = {
  screenshotIntervalSec: 60,
  retentionDays: 30,
  alertEmails: [],
  paymentDomains: [
    "jazzcash.com.pk",
    "easypaisa.com.pk",
    "nayapay.com",
    "sadapay.pk",
    "meezanbank.com",
    "hbl.com",
    "ubldigital.com",
    "alfalahbank.com",
    "zellepay.com",
    "cash.app",
    "venmo.com",
  ],
  triggerApps: [
    "WhatsApp",
    "Telegram",
    "Slack",
    "Zoom",
    "Messenger",
    "web.whatsapp.com",
    "web.telegram.org",
  ],
};

export async function getCompanySettings(companyId: string): Promise<CompanySettings> {
  const rows = await db.setting.findMany({ where: { companyId } });
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    screenshotIntervalSec: Number(map.get("screenshotIntervalSec")) || DEFAULT_COMPANY_SETTINGS.screenshotIntervalSec,
    retentionDays: Number(map.get("retentionDays")) || DEFAULT_COMPANY_SETTINGS.retentionDays,
    alertEmails: Array.isArray(map.get("alertEmails"))
      ? (map.get("alertEmails") as string[])
      : DEFAULT_COMPANY_SETTINGS.alertEmails,
    paymentDomains: Array.isArray(map.get("paymentDomains"))
      ? (map.get("paymentDomains") as string[])
      : DEFAULT_COMPANY_SETTINGS.paymentDomains,
    triggerApps: Array.isArray(map.get("triggerApps"))
      ? (map.get("triggerApps") as string[])
      : DEFAULT_COMPANY_SETTINGS.triggerApps,
  };
}

export async function setCompanySettings(
  companyId: string,
  partial: Partial<CompanySettings>,
): Promise<void> {
  const ops: Promise<unknown>[] = [];
  for (const [key, val] of Object.entries(partial)) {
    if (val === undefined) continue;
    const jsonVal = val as Prisma.InputJsonValue;
    ops.push(
      db.setting.upsert({
        where: { companyId_key: { companyId, key } },
        update: { value: jsonVal },
        create: { companyId, key, value: jsonVal },
      }),
    );
  }
  await Promise.all(ops);
}
