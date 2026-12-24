import { audit } from "@/lib/audit";
import { clearAuthCookies, getSessionAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, handle, json } from "@/lib/http";

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const admin = await getSessionAdmin();
  if (admin) {
    await db.session.updateMany({
      where: { id: admin.sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit({
      companyId: admin.companyId,
      actorAdminId: admin.adminId,
      action: "logout",
      ip: clientIp(req),
    });
  }
  await clearAuthCookies();
  return json({ ok: true });
});
