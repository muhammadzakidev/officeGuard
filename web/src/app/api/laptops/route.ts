import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const GET = handle(async (req: Request) => {
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const url = new URL(req.url);
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20));

  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const [laptops, total, company, pendingCodes] = await Promise.all([
    db.laptop.findMany({
      where: { companyId: admin.companyId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        agentLabel: true,
        status: true,
        watchlist: true,
        agentVersion: true,
        lastSeenAt: true,
        createdAt: true,
        _count: {
          select: {
            alerts: { where: { createdAt: { gte: startOfDay } } },
          },
        },
      },
    }),
    db.laptop.count({ where: { companyId: admin.companyId } }),
    db.company.findUnique({
      where: { id: admin.companyId },
      select: { planDeviceLimit: true, planExpiresAt: true },
    }),
    db.connectCode.findMany({
      where: { companyId: admin.companyId, usedAt: null, expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      take: 20,
      select: {
        id: true,
        laptopName: true,
        agentLabel: true,
        expiresAt: true,
        createdAt: true,
      },
    }),
  ]);

  return json({ laptops, pendingCodes, page, limit, total, company });
});
