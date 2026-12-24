import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const schema = z.object({ watchlist: z.boolean() }).strict();

export const PATCH = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw errors.badRequest("Invalid id");

  const body = await readJson(req, schema, 1024);

  const laptop = await db.laptop.findFirst({
    where: { id, companyId: admin.companyId },
    select: { id: true },
  });
  if (!laptop) throw errors.notFound();

  const updated = await db.laptop.update({
    where: { id: laptop.id },
    data: { watchlist: body.watchlist },
    select: { id: true, watchlist: true },
  });

  await audit({
    companyId: admin.companyId,
    actorAdminId: admin.adminId,
    action: "laptop.watchlist",
    targetType: "laptop",
    targetId: laptop.id,
    ip: clientIp(req),
    meta: { watchlist: body.watchlist },
  });

  return json({ laptop: updated });
});
