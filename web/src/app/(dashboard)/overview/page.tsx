import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCompanyDailyRiskScores } from "@/lib/risk-score";

export default async function OverviewPage() {
  const admin = await requireAdminPage();
  if (admin.role === "SUPER_ADMIN" || !admin.companyId) redirect("/admin");

  const now = new Date();
  const onlineCutoff = new Date(now.getTime() - 3 * 60 * 1000);
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const [onlineLaptops, totalLaptops, todayRedAlerts, todayPaymentEvents, recentAlerts, risks] = await Promise.all([
    db.laptop.count({
      where: { companyId: admin.companyId, status: "ACTIVE", lastSeenAt: { gte: onlineCutoff } },
    }),
    db.laptop.count({ where: { companyId: admin.companyId, status: "ACTIVE" } }),
    db.alert.count({
      where: { companyId: admin.companyId, severity: "RED", createdAt: { gte: startOfDay } },
    }),
    db.event.count({
      where: { companyId: admin.companyId, type: "PAYMENT_SITE", startedAt: { gte: startOfDay } },
    }),
    db.alert.findMany({
      where: { companyId: admin.companyId },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        type: true,
        severity: true,
        message: true,
        seenAt: true,
        createdAt: true,
        laptop: { select: { name: true, agentLabel: true } },
      },
    }),
    getCompanyDailyRiskScores(admin.companyId),
  ]);
  const topRisk = risks[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Overview</h1>
        <p className="text-xs text-slate-400 mt-0.5">Live payment leak monitoring summary</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-4">
          <div className="text-xs text-slate-400">Online Laptops</div>
          <div className="text-2xl font-semibold mt-1 text-emerald-400">
            {onlineLaptops} <span className="text-sm text-slate-500">/ {totalLaptops}</span>
          </div>
        </div>
        <div className="rounded-xl border border-red-500/30 bg-[#0d131c] p-4">
          <div className="text-xs text-slate-400">Today&apos;s RED Alerts</div>
          <div className="text-2xl font-semibold mt-1 text-red-400">{todayRedAlerts}</div>
        </div>
        <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-4">
          <div className="text-xs text-slate-400">Payment Site Events</div>
          <div className="text-2xl font-semibold mt-1">{todayPaymentEvents}</div>
        </div>
        <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c] p-4">
          <div className="text-xs text-slate-400">Highest Risk Laptop</div>
          {topRisk ? (
            <div className="mt-1">
              <div className="text-base font-semibold truncate">
                {topRisk.name}{" "}
                <span className={topRisk.score >= 35 ? "text-red-400" : "text-emerald-400"}>
                  ({topRisk.score}/100)
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">{topRisk.agentLabel}</div>
            </div>
          ) : (
            <div className="text-sm text-slate-500 mt-2">No active laptops</div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-[#1f2b3b] bg-[#0d131c]">
        <div className="px-4 py-3 border-b border-[#1f2b3b] flex items-center justify-between">
          <h2 className="text-sm font-medium">Recent Alerts</h2>
          <a href="/alerts" className="text-xs text-emerald-400 hover:underline">
            View all
          </a>
        </div>
        <div className="divide-y divide-[#1f2b3b]">
          {recentAlerts.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">No alerts yet.</div>
          ) : (
            recentAlerts.map((a) => (
              <a
                key={a.id}
                href={`/alerts?id=${a.id}`}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 hover:bg-[#141d29] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`shrink-0 text-[10px] font-semibold px-2 py-0.5 rounded ${
                      a.severity === "RED"
                        ? "bg-red-500/15 text-red-400 border border-red-500/30"
                        : "bg-amber-500/15 text-amber-400 border border-amber-500/30"
                    }`}
                  >
                    {a.severity}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm truncate">{a.message}</div>
                    <div className="text-xs text-slate-400">
                      {a.laptop?.name ?? "Unknown"} {a.laptop?.agentLabel ? `(${a.laptop.agentLabel})` : ""}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-slate-500 shrink-0">
                  {new Date(a.createdAt).toLocaleString()}
                </div>
              </a>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
