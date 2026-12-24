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
  const laptopId = url.searchParams.get("laptopId") || undefined;
  const severity = url.searchParams.get("severity") as "INFO" | "WARNING" | "RED" | null;
  const unseen = url.searchParams.get("unseen") === "true";

  const where = {
    companyId: admin.companyId,
    ...(laptopId ? { laptopId } : {}),
    ...(severity ? { severity } : {}),
    ...(unseen ? { seenAt: null } : {}),
  };

  const [alerts, total] = await Promise.all([
    db.alert.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        laptopId: true,
        type: true,
        severity: true,
        message: true,
        confidence: true,
        seenAt: true,
        resolvedOk: true,
        createdAt: true,
        laptop: { select: { name: true, agentLabel: true } },
      },
    }),
    db.alert.count({ where }),
  ]);

  return json({ alerts, page, limit, total });
});
