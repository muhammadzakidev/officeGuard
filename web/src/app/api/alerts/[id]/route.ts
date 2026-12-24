import { z } from "zod";
import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertSameOrigin, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const schema = z
  .object({
    markSeen: z.boolean().optional(),
    resolvedOk: z.boolean().optional(),
  })
  .strict();

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw errors.badRequest("Invalid id");
  const body = await readJson(req, schema, 1024);

  const existing = await db.alert.findFirst({
    where: { id, companyId: admin.companyId },
    select: { id: true, seenAt: true },
  });
  if (!existing) throw errors.notFound();

  const updated = await db.alert.update({
    where: { id: existing.id },
    data: {
      ...(body.markSeen && !existing.seenAt ? { seenAt: new Date() } : {}),
      ...(body.resolvedOk !== undefined ? { resolvedOk: body.resolvedOk } : {}),
    },
    select: { id: true, seenAt: true, resolvedOk: true },
  });

  return json({ alert: updated });
});
