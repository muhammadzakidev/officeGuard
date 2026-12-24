import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { clientIp, errors, handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";
import { createEvidenceReadUrl } from "@/lib/storage";

export const GET = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const admin = await requireCompanyAdmin();
  await enforce(`evidence:${admin.adminId}`, LIMITS.evidence.limit, LIMITS.evidence.windowSec);

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw errors.badRequest("Invalid id");

  const pack = await db.evidencePack.findFirst({
    where: { id, companyId: admin.companyId },
    select: { id: true, storageKey: true },
  });
  if (!pack || !pack.storageKey) throw errors.notFound();

  const url = await createEvidenceReadUrl(pack.storageKey);
  await audit({
    companyId: admin.companyId,
    actorAdminId: admin.adminId,
    action: "evidence.download",
    targetType: "evidence_pack",
    targetId: pack.id,
    ip: clientIp(req),
  });

  return json({ url, expiresInSeconds: 300 });
});
