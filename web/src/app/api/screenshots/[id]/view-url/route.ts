import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientIp, errors, handle, json } from "@/lib/http";
import { createEvidenceReadUrl } from "@/lib/storage";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw errors.badRequest("Invalid id");

  const shot = await db.screenshot.findFirst({
    where: { id, companyId: admin.companyId },
    select: { id: true, storageKey: true, processingStatus: true },
  });
  if (!shot || !shot.storageKey || shot.processingStatus !== "PROCESSED") {
    throw errors.notFound();
  }

  const url = await createEvidenceReadUrl(shot.storageKey);
  await audit({
    companyId: admin.companyId,
    actorAdminId: admin.adminId,
    action: "screenshot.view",
    targetType: "screenshot",
    targetId: shot.id,
    ip: clientIp(req),
  });

  return json({ url, expiresInSeconds: 300 });
});
