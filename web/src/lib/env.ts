import "server-only";
import { z } from "zod";

const b64Key = (name: string) =>
  z
    .string({ message: `${name} missing` })
    .refine((v) => Buffer.from(v, "base64").length >= 32, {
      message: `${name} kam az kam 32 random bytes (base64) hona chahiye`,
    });

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.url(),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: b64Key("JWT_ACCESS_SECRET"),
  ENCRYPTION_KEY: b64Key("ENCRYPTION_KEY"),
  HMAC_KEY: b64Key("HMAC_KEY"),
  SUPABASE_URL: z.string().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().default(""),
  SUPABASE_BUCKET_QUARANTINE: z.string().default("quarantine"),
  SUPABASE_BUCKET_EVIDENCE: z.string().default("evidence"),
  EMAIL_PROVIDER: z.enum(["gmail", "resend"]).default("gmail"),
  SMTP_HOST: z.string().default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().int().default(465),
  SMTP_USER: z.string().default(""),
  SMTP_APP_PASSWORD: z.string().default(""),
  RESEND_API_KEY: z.string().default(""),
  EMAIL_FROM: z.string().default(""),
  ALERT_FROM_NAME: z.string().default("OfficeGuard Alerts"),
  CRON_SECRET: z.string().default(""),
  MIN_AGENT_VERSION: z.string().default("0.1.0"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

/** Env sirf server par, pehli dafa parhne par validate. Ghalat ho to app start nahi hogi. */
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    // Sirf field ke naam log karein, values kabhi nahi
    const fields = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  cached = parsed.data;
  return cached;
}

export const isProd = () => process.env.NODE_ENV === "production";
