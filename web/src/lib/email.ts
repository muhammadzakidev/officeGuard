import "server-only";
import nodemailer from "nodemailer";
import { env } from "./env";

export interface EmailMessage {
  to: string[];
  subject: string;
  text: string;
  html?: string;
}

export interface EmailProvider {
  send(msg: EmailMessage): Promise<void>;
}

/** Phase 1-3: Gmail SMTP + App Password (PRD 2, 3.6). */
class GmailSmtpProvider implements EmailProvider {
  async send(msg: EmailMessage): Promise<void> {
    const cfg = env();
    if (!cfg.SMTP_USER || !cfg.SMTP_APP_PASSWORD) {
      console.info("[email-dry-run]", { to: msg.to, subject: msg.subject });
      return;
    }
    const transporter = nodemailer.createTransport({
      host: cfg.SMTP_HOST,
      port: cfg.SMTP_PORT,
      secure: cfg.SMTP_PORT === 465,
      auth: { user: cfg.SMTP_USER, pass: cfg.SMTP_APP_PASSWORD },
    });
    await transporter.sendMail({
      from: `"${cfg.ALERT_FROM_NAME}" <${cfg.SMTP_USER}>`,
      to: msg.to.join(", "),
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    });
  }
}

/** Phase 4 (bechne se pehle lazmi): Transactional email via Resend (own domain, SPF/DKIM/DMARC). */
class ResendEmailProvider implements EmailProvider {
  async send(msg: EmailMessage): Promise<void> {
    const cfg = env();
    if (!cfg.RESEND_API_KEY || !cfg.EMAIL_FROM) {
      throw new Error("RESEND_API_KEY and EMAIL_FROM are required when EMAIL_PROVIDER=resend");
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: `${cfg.ALERT_FROM_NAME} <${cfg.EMAIL_FROM}>`,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        html: msg.html,
      }),
    });
    if (!res.ok) {
      throw new Error(`Resend failed (${res.status})`);
    }
  }
}

const gmail = new GmailSmtpProvider();
const resend = new ResendEmailProvider();

export const emailProvider: EmailProvider = {
  send(msg: EmailMessage) {
    return env().EMAIL_PROVIDER === "resend" ? resend.send(msg) : gmail.send(msg);
  },
};

export function formatAlertEmailBody(params: {
  laptopName: string;
  detectedLast4: string | null;
  alertId: string;
  occurredAt: Date;
  appUrl: string;
}): { subject: string; text: string } {
  const base = params.appUrl.replace(/\/$/, "");
  const alertUrl = `${base}/alerts?id=${encodeURIComponent(params.alertId)}`;
  const last4Note = params.detectedLast4
    ? `Account ending in ****${params.detectedLast4}`
    : "Suspicious payment activity";
  return {
    subject: `🔴 RED ALERT — ${params.laptopName}`,
    text: [
      "OfficeGuard RED ALERT",
      `Laptop: ${params.laptopName}`,
      `Time: ${params.occurredAt.toISOString()}`,
      `Detail: ${last4Note}`,
      "",
      `View alert & screenshots (login required): ${alertUrl}`,
    ].join("\n"),
  };
}

/**
 * RED ALERT email (PRD 3.6, 7.5 #40):
 * Na screenshot attach hoga, na poora account number — sirf aakhri 4 digits aur dashboard link.
 */
export async function sendAlertEmail(params: {
  recipients: string[];
  laptopName: string;
  detectedLast4: string | null;
  alertId: string;
  occurredAt: Date;
}): Promise<void> {
  if (params.recipients.length === 0) return;
  const { subject, text } = formatAlertEmailBody({ ...params, appUrl: env().APP_URL });
  await emailProvider.send({ to: params.recipients, subject, text });
}
