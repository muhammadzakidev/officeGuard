import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";

export type AuditAction =
  | "login.success"
  | "login.failed"
  | "login.locked"
  | "logout"
  | "session.reuse_detected"
  | "screenshot.view"
  | "evidence.download"
  | "whitelist.add"
  | "whitelist.deactivate"
  | "laptop.connect_code"
  | "laptop.registered"
  | "laptop.revoke"
  | "laptop.watchlist"
  | "company.create"
  | "plan.change"
  | "settings.change"
  | "checker.repeated_miss";

/**
 * Audit log (PRD 7.5 #35). Sirf INSERT — app ke paas update/delete ka koi rasta nahi,
 * aur DB level par bhi app user ke liye UPDATE/DELETE revoke hai (dekhein prisma/sql/grants.sql).
 * Meta mein kabhi password/token/poora number nahi.
 */
export async function audit(entry: {
  companyId: string | null;
  actorAdminId: string | null;
  action: AuditAction;
  targetType?: string;
  targetId?: string;
  ip?: string;
  meta?: Prisma.InputJsonValue;
}): Promise<void> {
  await db.auditLog.create({
    data: {
      companyId: entry.companyId,
      actorAdminId: entry.actorAdminId,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      ip: entry.ip,
      meta: entry.meta,
    },
  });
}
