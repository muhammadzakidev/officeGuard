import "server-only";
import { env } from "./env";

function supabaseConfig() {
  const cfg = env();
  if (!cfg.SUPABASE_URL || !cfg.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Supabase Storage is not configured");
  }
  return {
    baseUrl: cfg.SUPABASE_URL.replace(/\/$/, ""),
    serviceKey: cfg.SUPABASE_SERVICE_ROLE_KEY,
    quarantineBucket: cfg.SUPABASE_BUCKET_QUARANTINE || "quarantine",
    evidenceBucket: cfg.SUPABASE_BUCKET_EVIDENCE || "evidence",
  };
}

function authHeaders(serviceKey: string): Record<string, string> {
  return {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
  };
}

/**
 * Supabase private `quarantine` bucket ke liye signed upload URL (PUT).
 * Service role key sirf server par rehti hai; agent ko sirf temporary upload URL milta hai.
 */
export async function createQuarantineUploadUrl(params: { key: string }): Promise<string> {
  const cfg = supabaseConfig();
  const res = await fetch(
    `${cfg.baseUrl}/storage/v1/object/upload/sign/${encodeURIComponent(cfg.quarantineBucket)}/${params.key}`,
    {
      method: "POST",
      headers: {
        ...authHeaders(cfg.serviceKey),
        "x-upsert": "true",
      },
    },
  );
  if (!res.ok) {
    throw new Error(`Supabase signed upload URL failed (${res.status})`);
  }
  const data = (await res.json()) as { url?: string };
  if (!data.url) throw new Error("Supabase signed upload URL missing");
  return `${cfg.baseUrl}/storage/v1${data.url}`;
}

/** Private `evidence` bucket se 5 minute ka signed GET URL (PRD 7.5 #36). */
export async function createEvidenceReadUrl(key: string): Promise<string> {
  const cfg = supabaseConfig();
  const res = await fetch(
    `${cfg.baseUrl}/storage/v1/object/sign/${encodeURIComponent(cfg.evidenceBucket)}/${key}`,
    {
      method: "POST",
      headers: {
        ...authHeaders(cfg.serviceKey),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ expiresIn: 300 }),
    },
  );
  if (!res.ok) {
    throw new Error(`Supabase signed read URL failed (${res.status})`);
  }
  const data = (await res.json()) as { signedURL?: string };
  if (!data.signedURL) throw new Error("Supabase signed read URL missing");
  return `${cfg.baseUrl}/storage/v1${data.signedURL}`;
}

/** Worker: quarantine se image download karta hai. */
export async function downloadQuarantineObject(key: string): Promise<Buffer> {
  const cfg = supabaseConfig();
  const res = await fetch(
    `${cfg.baseUrl}/storage/v1/object/${encodeURIComponent(cfg.quarantineBucket)}/${key}`,
    { headers: authHeaders(cfg.serviceKey) },
  );
  if (!res.ok) throw new Error(`Quarantine download failed (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

/** Worker: processing ke foran baad asal unmasked image delete (PRD 3.5). */
export async function deleteQuarantineObject(key: string): Promise<void> {
  const cfg = supabaseConfig();
  const res = await fetch(
    `${cfg.baseUrl}/storage/v1/object/${encodeURIComponent(cfg.quarantineBucket)}/${key}`,
    { method: "DELETE", headers: authHeaders(cfg.serviceKey) },
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Quarantine delete failed (${res.status})`);
  }
}

/** Worker / Evidence Pack: masked image ya PDF private `evidence` bucket mein upload. */
export async function uploadEvidenceObject(
  key: string,
  body: Buffer | Uint8Array,
  contentType: string,
): Promise<void> {
  const cfg = supabaseConfig();
  const res = await fetch(
    `${cfg.baseUrl}/storage/v1/object/${encodeURIComponent(cfg.evidenceBucket)}/${key}`,
    {
      method: "POST",
      headers: {
        ...authHeaders(cfg.serviceKey),
        "Content-Type": contentType,
        "x-upsert": "true",
      },
      body: Buffer.from(body),
    },
  );
  if (!res.ok) throw new Error(`Evidence upload failed (${res.status})`);
}

/** Evidence Pack builder: masked screenshot download. */
export async function downloadEvidenceObject(key: string): Promise<Buffer> {
  const cfg = supabaseConfig();
  const res = await fetch(
    `${cfg.baseUrl}/storage/v1/object/${encodeURIComponent(cfg.evidenceBucket)}/${key}`,
    { headers: authHeaders(cfg.serviceKey) },
  );
  if (!res.ok) throw new Error(`Evidence download failed (${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}
