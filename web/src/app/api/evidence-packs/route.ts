import { z } from "zod";
import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { generateEvidencePackPdf } from "@/lib/evidence-pdf";
import { assertSameOrigin, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const createSchema = z.object({ alertId: z.uuid() }).strict();

export const GET = handle(async (req: Request) => {
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const url = new URL(req.url);
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20));

  const [packs, total] = await Promise.all([
    db.evidencePack.findMany({
      where: { companyId: admin.companyId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        alertId: true,
        laptopId: true,
        createdAt: true,
        laptop: { select: { name: true, agentLabel: true } },
        alert: { select: { message: true, severity: true } },
      },
    }),
    db.evidencePack.count({ where: { companyId: admin.companyId } }),
  ]);

  return json({ packs, page, limit, total });
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`evidence:${admin.adminId}`, LIMITS.evidence.limit, LIMITS.evidence.windowSec);

  const body = await readJson(req, createSchema, 1024);
  const alert = await db.alert.findFirst({
    where: { id: body.alertId, companyId: admin.companyId },
    select: { id: true },
  });
  if (!alert) throw errors.notFound();

  // Reuse existing Evidence Pack for this alert so duplicate clicks don't create duplicates
  const existing = await db.evidencePack.findFirst({
    where: { companyId: admin.companyId, alertId: alert.id, storageKey: { not: null } },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (existing) {
    return json({ id: existing.id, reused: true });
  }

  const pack = await generateEvidencePackPdf({
    companyId: admin.companyId,
    alertId: alert.id,
    createdById: admin.adminId,
  });

  return json({ id: pack.id }, { status: 201 });
});
