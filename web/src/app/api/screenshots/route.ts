import { requireCompanyAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const GET = handle(async (req: Request) => {
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const url = new URL(req.url);
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(30, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "18", 10) || 18));
  const laptopId = url.searchParams.get("laptopId") || undefined;
  const aroundStr = url.searchParams.get("around") || undefined;

  let capturedFilter: { gte: Date; lte: Date } | undefined;
  if (aroundStr) {
    const t = new Date(aroundStr).getTime();
    if (!Number.isNaN(t)) {
      capturedFilter = { gte: new Date(t - 5 * 60 * 1000), lte: new Date(t + 5 * 60 * 1000) };
    }
  }

  const where = {
    companyId: admin.companyId,
    processingStatus: "PROCESSED" as const,
    storageKey: { not: null },
    ...(laptopId ? { laptopId } : {}),
    ...(capturedFilter ? { capturedAt: capturedFilter } : {}),
  };

  const [screenshots, total] = await Promise.all([
    db.screenshot.findMany({
      where,
      orderBy: { capturedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        laptopId: true,
        trigger: true,
        capturedAt: true,
        isPayment: true,
        ocrTextMasked: true,
        laptop: { select: { name: true, agentLabel: true } },
      },
    }),
    db.screenshot.count({ where }),
  ]);

  return json({ screenshots, page, limit, total });
});
