import { z } from "zod";
import { audit } from "@/lib/audit";
import { randomToken, sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { clientIp, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const schema = z
  .object({
    connectCode: z.string().trim().min(6).max(32),
    agentVersion: z.string().trim().min(1).max(32),
  })
  .strict();

export const POST = handle(async (req: Request) => {
  const ip = clientIp(req);
  await enforce(`agent-reg:ip:${ip}`, LIMITS.agentRegister.limit, LIMITS.agentRegister.windowSec);

  const body = await readJson(req, schema, 2048);
  const codeHash = sha256(body.connectCode.toUpperCase());
  const now = new Date();

  const code = await db.connectCode.findUnique({
    where: { codeHash },
    include: { company: { select: { id: true, planDeviceLimit: true, planExpiresAt: true } } },
  });
  if (!code || code.usedAt || code.expiresAt <= now) {
    throw errors.unauthorized();
  }
  if (code.company.planExpiresAt <= now) {
    throw errors.forbidden();
  }

  // Server-side plan device limit check (PRD 4.1)
  const activeCount = await db.laptop.count({
    where: { companyId: code.companyId, status: "ACTIVE" },
  });
  if (activeCount >= code.company.planDeviceLimit) {
    throw errors.conflict("Device limit reached");
  }

  const rawToken = randomToken(32);
  const tokenHash = sha256(rawToken);

  const laptop = await db.$transaction(async (tx) => {
    // Atomic claim: usedAt null check inside updateMany prevents race conditions
    const claimed = await tx.connectCode.updateMany({
      where: { id: code.id, usedAt: null },
      data: { usedAt: now },
    });
    if (claimed.count !== 1) throw errors.unauthorized();

    return tx.laptop.create({
      data: {
        companyId: code.companyId,
        name: code.laptopName,
        agentLabel: code.agentLabel,
        tokenHash,
        status: "ACTIVE",
        agentVersion: body.agentVersion,
        lastSeenAt: now,
      },
      select: { id: true, name: true, agentLabel: true },
    });
  });

  await audit({
    companyId: code.companyId,
    actorAdminId: null,
    action: "laptop.registered",
    targetType: "laptop",
    targetId: laptop.id,
    ip,
  });

  return json(
    {
      laptopId: laptop.id,
      name: laptop.name,
      agentLabel: laptop.agentLabel,
      token: rawToken,
      minAgentVersion: env().MIN_AGENT_VERSION,
    },
    { status: 201 },
  );
});
