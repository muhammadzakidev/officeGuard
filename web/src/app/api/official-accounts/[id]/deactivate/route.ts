import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireCompanyAdmin, verifyPassword } from "@/lib/auth";
import { db } from "@/lib/db";
import { emailProvider } from "@/lib/email";
import { assertSameOrigin, clientIp, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const schema = z.object({ currentPassword: z.string().min(1).max(200) }).strict();

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) throw errors.badRequest("Invalid id");
  const body = await readJson(req, schema, 2048);

  const adminRow = await db.admin.findUnique({
    where: { id: admin.adminId },
    select: { passwordHash: true },
  });
  if (!adminRow || !(await verifyPassword(adminRow.passwordHash, body.currentPassword))) {
    throw errors.forbidden();
  }

  const acct = await db.officialAccount.findFirst({
    where: { id, companyId: admin.companyId },
    select: { id: true, label: true, accountLast4: true, isActive: true },
  });
  if (!acct) throw errors.notFound();

  if (acct.isActive) {
    await db.officialAccount.update({
      where: { id: acct.id },
      data: {
        isActive: false,
        deactivatedById: admin.adminId,
        deactivatedAt: new Date(),
      },
    });
    await audit({
      companyId: admin.companyId,
      actorAdminId: admin.adminId,
      action: "whitelist.deactivate",
      targetType: "official_account",
      targetId: acct.id,
      ip: clientIp(req),
      meta: { label: acct.label, last4: acct.accountLast4 },
    });

    const admins = await db.admin.findMany({
      where: { companyId: admin.companyId },
      select: { email: true },
    });
    await emailProvider
      .send({
        to: admins.map((a) => a.email),
        subject: `Official account deactivated: ${acct.label} (****${acct.accountLast4})`,
        text: `Admin ${admin.email} deactivated official account "${acct.label}" ending in ****${acct.accountLast4} at ${new Date().toISOString()}.`,
      })
      .catch((e) => console.error("[whitelist-email-error]", (e as Error).message));
  }

  return json({ ok: true });
});
