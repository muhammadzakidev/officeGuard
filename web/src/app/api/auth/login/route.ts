import { z } from "zod";
import { audit } from "@/lib/audit";
import { createSessionForAdmin, setAuthCookies, verifyPassword } from "@/lib/auth";
import { sha256 } from "@/lib/crypto";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const loginSchema = z
  .object({
    email: z.email().max(254),
    password: z.string().min(1).max(200),
  })
  .strict();

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const ip = clientIp(req);
  await enforce(`login:ip:${ip}`, LIMITS.loginIp.limit, LIMITS.loginIp.windowSec);

  const body = await readJson(req, loginSchema, 4096);
  const email = body.email.trim().toLowerCase();
  await enforce(`login:email:${sha256(email)}`, LIMITS.loginEmail.limit, LIMITS.loginEmail.windowSec);

  const admin = await db.admin.findUnique({ where: { email } });

  // Temporary account lock check
  if (admin?.lockedUntil && admin.lockedUntil > new Date()) {
    await audit({
      companyId: admin.companyId,
      actorAdminId: admin.id,
      action: "login.locked",
      ip,
    });
    // PRD 7.1 #9: same generic response so attacker cannot enumerate emails
    throw errors.unauthorized();
  }

  const valid = admin ? await verifyPassword(admin.passwordHash, body.password) : false;
  if (!admin || !valid) {
    if (admin) {
      const fails = admin.failedLoginCount + 1;
      const lockMs = fails >= 10 ? 30 * 60 * 1000 : fails >= 5 ? 5 * 60 * 1000 : 0;
      await db.admin.update({
        where: { id: admin.id },
        data: {
          failedLoginCount: fails,
          lockedUntil: lockMs > 0 ? new Date(Date.now() + lockMs) : null,
        },
      });
      // Progressive delay
      await new Promise((r) => setTimeout(r, Math.min(fails * 250, 2000)));
    }
    await audit({
      companyId: admin?.companyId ?? null,
      actorAdminId: admin?.id ?? null,
      action: "login.failed",
      ip,
    });
    return json({ error: "Invalid email or password" }, { status: 401 });
  }

  // Success: reset fail count, issue new session + cookies
  await db.admin.update({
    where: { id: admin.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });

  const { accessToken, refreshToken } = await createSessionForAdmin({
    adminId: admin.id,
    companyId: admin.companyId,
    role: admin.role,
    email: admin.email,
    ip,
    userAgent: req.headers.get("user-agent") ?? "",
  });

  await setAuthCookies(accessToken, refreshToken);
  await audit({
    companyId: admin.companyId,
    actorAdminId: admin.id,
    action: "login.success",
    ip,
  });

  return json({
    admin: {
      id: admin.id,
      email: admin.email,
      role: admin.role,
      companyId: admin.companyId,
    },
  });
});
