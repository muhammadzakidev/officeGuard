import { randomBytes } from "node:crypto";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { hashPassword, requireSuperAdmin, validatePasswordStrength } from "@/lib/auth";
import { db } from "@/lib/db";
import { assertSameOrigin, clientIp, errors, handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const createCompanySchema = z
  .object({
    name: z.string().trim().min(2).max(120),
    planDeviceLimit: z.coerce.number().int().min(1).max(500),
    adminEmail: z.email().max(254),
    adminPassword: z.string().min(12).max(200),
  })
  .strict();

function toSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 54);
  return base.length >= 2 ? base : `company-${randomBytes(2).toString("hex")}`;
}

export const GET = handle(async (req: Request) => {
  const superAdmin = await requireSuperAdmin();
  await enforce(`admin:${superAdmin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const url = new URL(req.url);
  const page = Math.max(1, Number.parseInt(url.searchParams.get("page") ?? "1", 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(url.searchParams.get("limit") ?? "20", 10) || 20));

  const [companies, total] = await Promise.all([
    db.company.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        name: true,
        slug: true,
        planDeviceLimit: true,
        planExpiresAt: true,
        mode: true,
        createdAt: true,
        _count: {
          select: {
            laptops: { where: { status: "ACTIVE" } },
            alerts: true,
          },
        },
      },
    }),
    db.company.count(),
  ]);

  return json({ companies, page, limit, total });
});

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const superAdmin = await requireSuperAdmin();
  await enforce(`admin:${superAdmin.adminId}`, LIMITS.adminApi.limit, LIMITS.adminApi.windowSec);

  const body = await readJson(req, createCompanySchema, 8192);
  const pwErr = validatePasswordStrength(body.adminPassword);
  if (pwErr) throw errors.badRequest(pwErr);

  const email = body.adminEmail.trim().toLowerCase();
  const existingEmail = await db.admin.findUnique({ where: { email }, select: { id: true } });
  if (existingEmail) throw errors.conflict("Admin email already exists");

  let slug = toSlug(body.name);
  const existingSlug = await db.company.findUnique({ where: { slug }, select: { id: true } });
  if (existingSlug) {
    slug = `${slug.slice(0, 56)}-${randomBytes(2).toString("hex")}`;
  }

  const passwordHash = await hashPassword(body.adminPassword);
  const planExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const created = await db.$transaction(async (tx) => {
    const company = await tx.company.create({
      data: {
        name: body.name,
        slug,
        planDeviceLimit: body.planDeviceLimit,
        planExpiresAt,
        mode: "SILENT",
      },
      select: {
        id: true,
        name: true,
        slug: true,
        planDeviceLimit: true,
        planExpiresAt: true,
        mode: true,
        createdAt: true,
      },
    });
    const admin = await tx.admin.create({
      data: {
        companyId: company.id,
        email,
        passwordHash,
        role: "COMPANY_ADMIN",
      },
      select: { id: true, email: true, role: true },
    });
    return { company, admin };
  });

  await audit({
    companyId: created.company.id,
    actorAdminId: superAdmin.adminId,
    action: "company.create",
    targetType: "company",
    targetId: created.company.id,
    ip: clientIp(req),
    meta: { planDeviceLimit: body.planDeviceLimit, mode: "SILENT" },
  });

  return json(created, { status: 201 });
});
