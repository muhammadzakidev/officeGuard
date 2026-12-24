import { requireSuperAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const GET = handle(async (req: Request) => {
  const admin = await requireSuperAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const url = new URL(req.url);
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "25", 10) || 25));

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        companyId: true,
        action: true,
        targetType: true,
        targetId: true,
        ip: true,
        createdAt: true,
        actor: { select: { email: true, role: true } },
      },
    }),
    db.auditLog.count(),
  ]);

  return json({ logs, page, limit, total });
});
