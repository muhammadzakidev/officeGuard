import { getCompanySettings } from "@/lib/company-settings";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { errors, handle, json } from "@/lib/http";
import { deleteQuarantineObject } from "@/lib/storage";

/**
 * Vercel Cron (PRD 2, 7.5 #37):
 * - Deletes expired sessions & rate_limits
 * - Deletes screenshots older than company's retentionDays (default 30)
 * - Cleans any stale quarantine keys older than 24h
 */
export const POST = handle(async (req: Request) => {
  const secret = env().CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || auth !== `Bearer ${secret}`) {
    throw errors.unauthorized();
  }

  const now = new Date();
  await Promise.all([
    db.rateLimit.deleteMany({ where: { windowEnd: { lt: now } } }),
    db.session.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);

  // Quarantine safety cleanup (>24h)
  const qCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const staleQ = await db.screenshot.findMany({
    where: { quarantineKey: { not: null }, createdAt: { lt: qCutoff } },
    take: 100,
    select: { id: true, quarantineKey: true },
  });
  for (const s of staleQ) {
    if (s.quarantineKey) await deleteQuarantineObject(s.quarantineKey).catch(() => {});
    await db.screenshot.update({
      where: { id: s.id },
      data: { quarantineKey: null, processingStatus: "FAILED" },
    });
  }

  // Per-company retention cleanup
  const companies = await db.company.findMany({ select: { id: true } });
  let deletedScreenshots = 0;
  for (const c of companies) {
    const settings = await getCompanySettings(c.id);
    const cutoff = new Date(now.getTime() - settings.retentionDays * 24 * 60 * 60 * 1000);
    const res = await db.screenshot.deleteMany({
      where: { companyId: c.id, capturedAt: { lt: cutoff } },
    });
    deletedScreenshots += res.count;
  }

  return json({ ok: true, staleQuarantineCleaned: staleQ.length, deletedScreenshots });
});
