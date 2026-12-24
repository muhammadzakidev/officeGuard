import "server-only";
import { db } from "./db";
import { errors } from "./http";

/**
 * Fixed-window rate limiter, Postgres mein (serverless instances ke beech shared).
 * Ek atomic upsert — race-safe.
 */
export async function hit(key: string, limit: number, windowSec: number): Promise<{ ok: boolean; count: number }> {
  const rows = await db.$queryRaw<Array<{ count: number }>>`
    INSERT INTO rate_limits (key, count, window_end)
    VALUES (${key}, 1, now() + make_interval(secs => ${windowSec}))
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN rate_limits.window_end < now() THEN 1 ELSE rate_limits.count + 1 END,
      window_end = CASE WHEN rate_limits.window_end < now()
        THEN now() + make_interval(secs => ${windowSec}) ELSE rate_limits.window_end END
    RETURNING count`;
  const count = Number(rows[0]?.count ?? 0);
  return { ok: count <= limit, count };
}

export async function enforce(key: string, limit: number, windowSec: number): Promise<void> {
  const r = await hit(key, limit, windowSec);
  if (!r.ok) throw errors.tooMany();
}

export const LIMITS = {
  loginIp: { limit: 20, windowSec: 15 * 60 },
  loginEmail: { limit: 10, windowSec: 15 * 60 },
  refresh: { limit: 60, windowSec: 15 * 60 },
  adminApi: { limit: 600, windowSec: 60 },
  agentApi: { limit: 240, windowSec: 60 },
  agentRegister: { limit: 10, windowSec: 60 * 60 },
  checkerIp: { limit: 10, windowSec: 60 * 60 },
  evidence: { limit: 20, windowSec: 60 * 60 },
} as const;
