import { z } from "zod";
import { audit } from "@/lib/audit";
import { requireCompanyAdmin, verifyPassword } from "@/lib/auth";
import { encryptField, hmac } from "@/lib/crypto";
import { db } from "@/lib/db";
import { last4, normalizeAccount } from "@/lib/detect";
import { emailProvider } from "@/lib/email";
import { assertSameOrigin, clientIp, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const createSchema = z
  .object({
    label: z.string().trim().min(2).max(120),
    type: z.enum(["BANK", "IBAN", "JAZZCASH", "EASYPAISA", "RAAST", "ZELLE", "CASHAPP", "VENMO", "OTHER"]),
    providerName: z.string().trim().max(120).optional(),
    accountNumber: z.string().trim().min(4).max(64),
    validUntil: z.iso.datetime().optional(),
    // Re-auth lazmi (PRD 3.1: whitelist change high-risk kaam hai)
    currentPassword: z.string().min(1).max(200),
  })
  .strict();

export const GET = handle(async (req: Request) => {
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const url = new URL(req.url);
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20));

  // Kabhi poora account number ya accountEncrypted wapas nahi bhejna (PRD 7.3 #20)
  const [accounts, total] = await Promise.all([
    db.officialAccount.findMany({
      where: { companyId: admin.companyId },
      orderBy: [{ isActive: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        label: true,
        type: true,
        providerName: true,
        accountLast4: true,
        isActive: true,
        validUntil: true,
        createdAt: true,
        deactivatedAt: true,
      },
    }),
    db.officialAccount.count({ where: { companyId: admin.companyId } }),
  ]);

  return json({ accounts, page, limit, total });
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const admin = await requireCompanyAdmin();
  await enforce(`admin:${admin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const body = await readJson(req, createSchema, 4096);

  // Re-auth check
  const adminRow = await db.admin.findUnique({
    where: { id: admin.adminId },
    select: { passwordHash: true },
  });
  if (!adminRow || !(await verifyPassword(adminRow.passwordHash, body.currentPassword))) {
    throw errors.forbidden();
  }

  const normalized = normalizeAccount(body.accountNumber);
  if (normalized.length < 4) throw errors.badRequest("Invalid account number");

  const accountHmac = hmac("official_account", normalized);
  const accountLast4 = last4(normalized);
  const accountEncrypted = encryptField(normalized);

  const created = await db.officialAccount.create({
    data: {
      companyId: admin.companyId,
      label: body.label,
      type: body.type,
      providerName: body.providerName || null,
      accountHmac,
      accountLast4,
      accountEncrypted,
      validUntil: body.validUntil ? new Date(body.validUntil) : null,
      createdById: admin.adminId,
    },
    select: {
      id: true,
      label: true,
      type: true,
      providerName: true,
      accountLast4: true,
      isActive: true,
      validUntil: true,
      createdAt: true,
    },
  });

  await audit({
    companyId: admin.companyId,
    actorAdminId: admin.adminId,
    action: "whitelist.add",
    targetType: "official_account",
    targetId: created.id,
    ip: clientIp(req),
    meta: { label: created.label, last4: accountLast4 },
  });

  // Notify all company admins on whitelist change (PRD 3.1)
  const admins = await db.admin.findMany({
    where: { companyId: admin.companyId },
    select: { email: true },
  });
  await emailProvider
    .send({
      to: admins.map((a) => a.email),
      subject: `Official account added: ${created.label} (****${accountLast4})`,
      text: `Admin ${admin.email} added official account "${created.label}" ending in ****${accountLast4} at ${new Date().toISOString()}.`,
    })
    .catch((e) => console.error("[whitelist-email-error]", (e as Error).message));

  return json({ account: created }, { status: 201 });
});
