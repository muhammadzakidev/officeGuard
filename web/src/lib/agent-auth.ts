import "server-only";
import { sha256 } from "./crypto";
import { db } from "./db";
import { env } from "./env";
import { errors } from "./http";

export interface AuthenticatedLaptop {
  laptopId: string;
  companyId: string;
  mode: "SILENT" | "PREVENTION";
  watchlist: boolean;
}

function compareSemver(a: string, b: string): number {
  const pa = a.split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Agent routes ke liye laptop bearer token verification (PRD 6, 4.2, 4.3).
 * Admin token se agent route kabhi nahi chalega (PRD 7.5 #39).
 */
export async function requireAgent(req: Request): Promise<AuthenticatedLaptop> {
  const authHeader = req.headers.get("authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) throw errors.unauthorized();
  const rawToken = authHeader.slice(7).trim();
  if (rawToken.length < 20) throw errors.unauthorized();

  const agentVersion = req.headers.get("x-agent-version") ?? "";
  if (!agentVersion || compareSemver(agentVersion, env().MIN_AGENT_VERSION) < 0) {
    throw errors.forbidden();
  }

  const tokenHash = sha256(rawToken);
  const laptop = await db.laptop.findUnique({
    where: { tokenHash },
    include: {
      company: {
        select: { id: true, mode: true, planExpiresAt: true },
      },
    },
  });

  if (!laptop || laptop.status !== "ACTIVE") throw errors.unauthorized();
  if (laptop.company.planExpiresAt <= new Date()) throw errors.forbidden();

  return {
    laptopId: laptop.id,
    companyId: laptop.companyId,
    mode: laptop.company.mode,
    watchlist: laptop.watchlist,
  };
}
