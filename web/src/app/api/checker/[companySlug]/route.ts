import { z } from "zod";
import { audit } from "@/lib/audit";
import { hmac } from "@/lib/crypto";
import { db } from "@/lib/db";
import { last4, normalizeAccount } from "@/lib/detect";
import { clientIp, errors, handle, json, readJson } from "@/lib/http";
import { hit, LIMITS } from "@/lib/rate-limit";

const schema = z
  .object({
    accountNumber: z.string().trim().min(4).max(64),
  })
  .strict();

export const POST = handle(async (req: Request, ctx: { params: Promise<{ companySlug: string }> }) => {
  const ip = clientIp(req);
  const ipHash = hmac("checker_ip", ip);

  const { companySlug } = await ctx.params;
  if (!/^[a-z0-9-]{2,64}$/.test(companySlug)) throw errors.notFound();

  const rl = await hit(`checker:${companySlug}:${ipHash}`, LIMITS.checkerIp.limit, LIMITS.checkerIp.windowSec);
  if (!rl.ok) throw errors.tooMany();

  const company = await db.company.findUnique({
    where: { slug: companySlug },
    select: { id: true, name: true, planExpiresAt: true },
  });
  if (!company) throw errors.notFound();

  const body = await readJson(req, schema, 1024);
  const normalized = normalizeAccount(body.accountNumber);
  if (normalized.length < 4) throw errors.badRequest("Invalid account number");

  const now = new Date();
  const checkedHmac = hmac("official_account", normalized);
  const checkedLast4 = last4(normalized);

  const match = await db.officialAccount.findFirst({
    where: {
      companyId: company.id,
      accountHmac: checkedHmac,
      isActive: true,
      OR: [{ validUntil: null }, { validUntil: { gt: now } }],
    },
    select: { id: true },
  });

  const matched = Boolean(match);

  // Sirf HMAC aur last4 log hota hai, poora number kabhi nahi (PRD 3.2)
  await db.checkerCheck.create({
    data: {
      companyId: company.id,
      checkedHmac,
      checkedLast4,
      matched,
      ipHash,
    },
  });

  if (!matched) {
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentMisses = await db.checkerCheck.count({
      where: {
        companyId: company.id,
        ipHash,
        matched: false,
        createdAt: { gte: oneHourAgo },
      },
    });
    if (recentMisses >= 5) {
      await audit({
        companyId: company.id,
        actorAdminId: null,
        action: "checker.repeated_miss",
        targetType: "company",
        targetId: company.id,
        ip,
        meta: { missesLastHour: recentMisses, last4: checkedLast4 },
      });
    }
  }

  return json({
    matched,
    companyName: company.name,
    last4: checkedLast4,
    message: matched
      ? "Ye is company ka official account hai."
      : "Ye is company ka official account NAHI hai. Payment na karein, company se rabta karein.",
  });
});
