import "server-only";
import { hmac } from "./crypto";
import { db } from "./db";
import { findAccounts, last4, normalizeAccount } from "./detect";
import { sendAlertEmail } from "./email";
import { getCompanySettings } from "./company-settings";

const DEDUPE_WINDOW_MS = 10 * 60 * 1000; // 10 min dedupe window (PRD 4.5)

/**
 * Text (clipboard ya OCR) mein account numbers check karta hai;
 * agar whitelist se match na ho to RED ALERT + dedupe + email notification.
 */
export async function evaluateTextForCompany(params: {
  companyId: string;
  laptopId: string;
  laptopName: string;
  text: string;
  screenshotId?: string;
}): Promise<{ alertsCreated: number; unmatchedLast4: string[] }> {
  const matches = findAccounts(params.text);
  if (matches.length === 0) return { alertsCreated: 0, unmatchedLast4: [] };

  const now = new Date();
  let alertsCreated = 0;
  const unmatchedLast4: string[] = [];

  for (const m of matches) {
    const normalized = normalizeAccount(m.raw);
    if (normalized.length < 7) continue;

    const detectedHmac = hmac("official_account", normalized);
    const detectedLast4 = last4(normalized);

    const official = await db.officialAccount.findFirst({
      where: {
        companyId: params.companyId,
        accountHmac: detectedHmac,
        isActive: true,
        OR: [{ validUntil: null }, { validUntil: { gt: now } }],
      },
      select: { id: true },
    });

    const matched = Boolean(official);
    await db.detection.create({
      data: {
        companyId: params.companyId,
        laptopId: params.laptopId,
        screenshotId: params.screenshotId ?? null,
        detectedLast4,
        detectedHmac,
        kind: m.kind,
        matched,
        confidence: m.confidence,
      },
    });

    if (matched) continue;
    unmatchedLast4.push(detectedLast4);

    const dedupeKey = `unknown:${params.laptopId}:${detectedHmac}`;
    const recent = await db.alert.findFirst({
      where: {
        companyId: params.companyId,
        dedupeKey,
        createdAt: { gte: new Date(Date.now() - DEDUPE_WINDOW_MS) },
      },
      select: { id: true },
    });
    if (recent) continue;

    const alert = await db.alert.create({
      data: {
        companyId: params.companyId,
        laptopId: params.laptopId,
        type: "UNKNOWN_ACCOUNT",
        severity: "RED",
        message: `Unrecognized ${m.kind} ending in ****${detectedLast4} detected`,
        dedupeKey,
        confidence: m.confidence,
      },
    });
    alertsCreated += 1;

    await dispatchAlertEmail({
      companyId: params.companyId,
      alertId: alert.id,
      laptopName: params.laptopName,
      detectedLast4,
      occurredAt: now,
    });
  }

  if (unmatchedLast4.length > 0) {
    await checkCustomerLeakPattern(params.companyId, params.laptopId, params.laptopName);
  }

  return { alertsCreated, unmatchedLast4 };
}

/**
 * Customer Leak Alert (PRD 3.4):
 * Pattern: 5 min mein clipboard copy -> WhatsApp/chat app khula -> ajnabi account detection.
 */
async function checkCustomerLeakPattern(
  companyId: string,
  laptopId: string,
  laptopName: string,
): Promise<void> {
  const fiveMinAgo = new Date(Date.now() - 5 * 60 * 1000);
  const dedupeKey = `leak:${laptopId}`;
  const recentLeak = await db.alert.findFirst({
    where: {
      companyId,
      dedupeKey,
      createdAt: { gte: new Date(Date.now() - 15 * 60 * 1000) },
    },
    select: { id: true },
  });
  if (recentLeak) return;

  const events = await db.event.findMany({
    where: { companyId, laptopId, startedAt: { gte: fiveMinAgo } },
    orderBy: { startedAt: "asc" },
    take: 50,
    select: { type: true, appName: true, windowTitle: true },
  });

  const hasClipboard = events.some((e) => e.type === "CLIPBOARD");
  const hasChatApp = events.some((e) => {
    const text = `${e.appName ?? ""} ${e.windowTitle ?? ""}`.toLowerCase();
    return text.includes("whatsapp") || text.includes("telegram");
  });

  if (hasClipboard && hasChatApp) {
    const alert = await db.alert.create({
      data: {
        companyId,
        laptopId,
        type: "CUSTOMER_LEAK",
        severity: "RED",
        message: "Customer data bahir le janay ka shak (clipboard + WhatsApp + unknown account)",
        dedupeKey,
        confidence: 0.85,
      },
    });
    await dispatchAlertEmail({
      companyId,
      alertId: alert.id,
      laptopName,
      detectedLast4: null,
      occurredAt: new Date(),
    });
  }
}

export async function dispatchAlertEmail(params: {
  companyId: string;
  alertId: string;
  laptopName: string;
  detectedLast4: string | null;
  occurredAt: Date;
}): Promise<void> {
  const settings = await getCompanySettings(params.companyId);
  let recipients = settings.alertEmails;
  if (recipients.length === 0) {
    const admins = await db.admin.findMany({
      where: { companyId: params.companyId },
      select: { email: true },
    });
    recipients = admins.map((a) => a.email);
  }
  if (recipients.length === 0) return;

  const notif = await db.alertNotification.create({
    data: {
      companyId: params.companyId,
      alertId: params.alertId,
      channel: "email",
      recipient: recipients.join(",").slice(0, 254),
      status: "QUEUED",
    },
  });

  try {
    await sendAlertEmail({
      recipients,
      laptopName: params.laptopName,
      detectedLast4: params.detectedLast4,
      alertId: params.alertId,
      occurredAt: params.occurredAt,
    });
    await db.alertNotification.update({
      where: { id: notif.id },
      data: { status: "SENT", sentAt: new Date() },
    });
  } catch (e) {
    await db.alertNotification.update({
      where: { id: notif.id },
      data: { status: "FAILED", error: (e as Error).message.slice(0, 300) },
    });
  }
}
