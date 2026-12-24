import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const updateSchema = z
  .object({
    planDeviceLimit: z.number().int().min(1).max(500).optional(),
    planExpiresAt: z.iso.datetime().optional(),
    mode: z.enum(["SILENT", "PREVENTION"]).optional(),
  })
  .strict();

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const superAdmin = await requireSuperAdmin();
  await enforce(`admin:${superAdmin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw errors.badRequest("Invalid id");

  const body = await readJson(req, updateSchema, 4096);
  const existing = await db.company.findUnique({ where: { id }, select: { id: true } });
  if (!existing) throw errors.notFound();

  const updated = await db.company.update({
    where: { id },
    data: {
      ...(body.planDeviceLimit !== undefined ? { planDeviceLimit: body.planDeviceLimit } : {}),
      ...(body.planExpiresAt !== undefined ? { planExpiresAt: new Date(body.planExpiresAt) } : {}),
      ...(body.mode !== undefined ? { mode: body.mode } : {}),
    },
    select: {
      id: true,
      name: true,
      slug: true,
      planDeviceLimit: true,
      planExpiresAt: true,
      mode: true,
    },
  });

  await audit({
    companyId: id,
    actorAdminId: superAdmin.adminId,
    action: "plan.change",
    targetType: "company",
    targetId: id,
    ip: clientIp(req),
    meta: body,
  });

  return json({ company: updated });
});
