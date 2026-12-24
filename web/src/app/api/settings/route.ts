import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireCompanyAdmin } from "@/lib/auth";
import { DEFAULT_COMPANY_SETTINGS, getCompanySettings, setCompanySettings } from "@/lib/company-settings";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const updateSchema = z
  .object({
    mode: z.enum(["SILENT", "PREVENTION"]).optional(),
    screenshotIntervalSec: z.number().int().min(15).max(600).optional(),
    retentionDays: z.number().int().min(7).max(90).optional(),
    alertEmails: z.array(z.email().max(254)).max(10).optional(),
    paymentDomains: z.array(z.string().trim().min(3).max(120)).max(100).optional(),
    triggerApps: z.array(z.string().trim().min(2).max(120)).max(50).optional(),
  })
  .strict();

export const GET = handle(async () => {
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const [company, settings] = await Promise.all([
    db.company.findUnique({
      where: { id: admin.companyId },
      select: { mode: true, planDeviceLimit: true, planExpiresAt: true },
    }),
    getCompanySettings(admin.companyId),
  ]);

  return json({
    mode: company?.mode ?? "SILENT",
    planDeviceLimit: company?.planDeviceLimit ?? 0,
    planExpiresAt: company?.planExpiresAt ?? null,
    defaults: DEFAULT_COMPANY_SETTINGS,
    ...settings,
  });
});

export const PATCH = handle(async (req: Request) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const body = await readJson(req, updateSchema, 8192);
  if (body.mode) {
    await db.company.update({
      where: { id: admin.companyId },
      data: { mode: body.mode },
    });
  }

  await setCompanySettings(admin.companyId, {
    screenshotIntervalSec: body.screenshotIntervalSec,
    retentionDays: body.retentionDays,
    alertEmails: body.alertEmails,
    paymentDomains: body.paymentDomains,
    triggerApps: body.triggerApps,
  });

  await audit({
    companyId: admin.companyId,
    actorAdminId: admin.adminId,
    action: "settings.change",
    targetType: "company",
    targetId: admin.companyId,
    ip: clientIp(req),
  });

  return json({ ok: true });
});
