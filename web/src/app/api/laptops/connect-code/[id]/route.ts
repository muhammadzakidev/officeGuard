import { z } from "zod";
import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertSameOrigin, errors, handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const DELETE = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw errors.badRequest("Invalid id");

  const deleted = await db.connectCode.deleteMany({
    where: { id, companyId: admin.companyId, usedAt: null },
  });
  if (deleted.count === 0) throw errors.notFound();

  return json({ ok: true });
});
