import "server-only";
import { db } from "./db";

export interface LaptopRisk {
  laptopId: string;
  name: string;
  agentLabel: string;
  score: number;
  todayAlerts: number;
}

/**
 * Saada daily risk score (0–100) har laptop ke liye (PRD 3.8):
 * - Unknown account / Customer leak alert: +35 each
 * - Payment site event: +5 each (max +20)
 * - Watchlist ON: +10
 */
export async function getCompanyDailyRiskScores(companyId: string): Promise<LaptopRisk[]> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const laptops = await db.laptop.findMany({
    where: { companyId, status: "ACTIVE" },
    select: {
      id: true,
      name: true,
      agentLabel: true,
      watchlist: true,
      alerts: {
        where: { createdAt: { gte: startOfDay }, resolvedOk: false },
        select: { type: true, severity: true },
      },
      events: {
        where: { startedAt: { gte: startOfDay }, type: "PAYMENT_SITE" },
        select: { id: true },
      },
    },
  });

  return laptops
    .map((l) => {
      let score = l.watchlist ? 10 : 0;
      for (const a of l.alerts) {
        score += a.severity === "RED" ? 35 : 15;
      }
      score += Math.min(20, l.events.length * 5);
      return {
        laptopId: l.id,
        name: l.name,
        agentLabel: l.agentLabel,
        score: Math.min(100, score),
        todayAlerts: l.alerts.length,
      };
    })
    .sort((a, b) => b.score - a.score);
}
