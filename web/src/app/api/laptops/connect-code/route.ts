import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireCompanyAdmin } from "@/lib/auth";
import { randomToken, sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const schema = z
  .object({
    laptopName: z.string().trim().min(2).max(120),
    agentLabel: z.string().trim().min(1).max(120),
  })
  .strict();

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const body = await readJson(req, schema, 4096);
  const now = new Date();

  const company = await db.company.findUnique({
    where: { id: admin.companyId },
    select: { planDeviceLimit: true, planExpiresAt: true },
  });
  if (!company) throw errors.notFound();
  if (company.planExpiresAt <= now) throw errors.forbidden();

  // Server-side plan limit enforcement (PRD 4.1)
  const [activeLaptops, pendingCodes] = await Promise.all([
    db.laptop.count({ where: { companyId: admin.companyId, status: "ACTIVE" } }),
    db.connectCode.count({
      where: { companyId: admin.companyId, usedAt: null, expiresAt: { gt: now } },
    }),
  ]);
  if (activeLaptops + pendingCodes >= company.planDeviceLimit) {
    throw errors.conflict(`Device limit reached (${company.planDeviceLimit}). Remove a laptop or upgrade plan.`);
  }

  // Human-friendly 12-char uppercase code (e.g. OG-XXXX-XXXX) + 4 hour expiry (PRD 7.4 #30)
  const rawPart = randomToken(9).replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 8);
  const connectCode = `OG-${rawPart.slice(0, 4)}-${rawPart.slice(4, 8)}`;
  const codeHash = sha256(connectCode);
  const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000);

  const created = await db.connectCode.create({
    data: {
      companyId: admin.companyId,
      codeHash,
      laptopName: body.laptopName,
      agentLabel: body.agentLabel,
      expiresAt,
    },
    select: { id: true, expiresAt: true },
  });

  await audit({
    companyId: admin.companyId,
    actorAdminId: admin.adminId,
    action: "laptop.connect_code",
    targetType: "connect_code",
    targetId: created.id,
    ip: clientIp(req),
  });

  return json({ id: created.id, connectCode, expiresAt: created.expiresAt }, { status: 201 });
});
