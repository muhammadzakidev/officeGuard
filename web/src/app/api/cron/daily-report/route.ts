import { getCompanySettings } from "@/lib/company-settings";
import { db } from "@/lib/db";
import { emailProvider } from "@/lib/email";
import { env } from "@/lib/env";
import { errors, handle, json } from "@/lib/http";
import { getCompanyDailyRiskScores } from "@/lib/risk-score";

/**
 * 3-Line Daily Report Cron (PRD 3.8):
 * 1. Aaj kitne alert
 * 2. Kis laptop par sab se zyada shak
 * 3. Koi action chahiye ya nahi
 */
export const POST = handle(async (req: Request) => {
  const secret = env().CRON_SECRET;
  const auth = req.headers.get("authorization") ?? "";
  if (!secret || auth !== `Bearer ${secret}`) throw errors.unauthorized();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const companies = await db.company.findMany({
    where: { planExpiresAt: { gt: new Date() } },
    select: { id: true, name: true },
  });

  let sent = 0;
  for (const c of companies) {
    const settings = await getCompanySettings(c.id);
    let recipients = settings.alertEmails;
    if (recipients.length === 0) {
      const admins = await db.admin.findMany({
        where: { companyId: c.id },
        select: { email: true },
      });
      recipients = admins.map((a) => a.email);
    }
    if (recipients.length === 0) continue;

    const [todayAlerts, redOpen, risks] = await Promise.all([
      db.alert.count({ where: { companyId: c.id, createdAt: { gte: startOfDay } } }),
      db.alert.count({
        where: { companyId: c.id, createdAt: { gte: startOfDay }, severity: "RED", resolvedOk: false },
      }),
      getCompanyDailyRiskScores(c.id),
    ]);

    const top = risks[0];
    const line1 = `1. Aaj ke alerts: ${todayAlerts} (${redOpen} unresolved RED).`;
    const line2 = top
      ? `2. Sab se zyada risk: ${top.name} (${top.agentLabel}) — Risk Score ${top.score}/100.`
      : "2. Sab se zyada risk: koi active laptop nahi.";
    const line3 =
      redOpen > 0
        ? "3. Action: Haan — dashboard par RED alerts review karein."
        : "3. Action: Nahi — aaj sab normal raha.";

    await emailProvider.send({
      to: recipients,
      subject: `OfficeGuard Daily Report — ${c.name}`,
      text: [line1, line2, line3].join("\n"),
    });
    sent += 1;
  }

  return json({ ok: true, companiesReported: sent });
});
