import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, errors, handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw errors.badRequest("Invalid id");

  // Tenant isolation: companyId session se aata hai (PRD 7.1 #7)
  const laptop = await db.laptop.findFirst({
    where: { id, companyId: admin.companyId },
    select: { id: true, status: true },
  });
  if (!laptop) throw errors.notFound();

  await db.laptop.update({
    where: { id: laptop.id },
    data: { status: "REVOKED", revokedAt: new Date() },
  });

  await audit({
    companyId: admin.companyId,
    actorAdminId: admin.adminId,
    action: "laptop.revoke",
    targetType: "laptop",
    targetId: laptop.id,
    ip: clientIp(req),
  });

  return json({ ok: true });
});
