import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const GET = handle(async () => {
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const [company, checks] = await Promise.all([
    db.company.findUnique({ where: { id: admin.companyId }, select: { slug: true, name: true } }),
    db.checkerCheck.findMany({
      where: { companyId: admin.companyId },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: { id: true, checkedLast4: true, matched: true, createdAt: true },
    }),
  ]);

  const baseUrl = env().APP_URL.replace(/\/$/, "");
  return json({
    publicUrl: company ? `${baseUrl}/check/${company.slug}` : "",
    checks,
  });
});
