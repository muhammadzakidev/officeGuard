import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "./env";

/** Saada error jawab — andar ki tafseel kabhi nahi (PRD 7.3 #24, 7.5 #32). */
export class HttpError extends Error {
  constructor(
    public status: number,
    public publicMessage: string,
  ) {
    super(publicMessage);
  }
}

export const errors = {
  badRequest: (m = "Invalid request") => new HttpError(400, m),
  unauthorized: () => new HttpError(401, "Unauthorized"),
  forbidden: () => new HttpError(403, "Forbidden"),
  notFound: () => new HttpError(404, "Not found"),
  tooLarge: () => new HttpError(413, "Request too large"),
  tooMany: () => new HttpError(429, "Too many requests. Try again later."),
  conflict: (m = "Conflict") => new HttpError(409, m),
};

export function json<T>(data: T, init?: ResponseInit): NextResponse {
  const res = NextResponse.json(data, init);
  res.headers.set("Cache-Control", "no-store");
  return res;
}

/** Route handler wrapper: HttpError -> saada jawab; baqi sab 500 bina stack trace. */
export function handle<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.publicMessage }, { status: e.status });
      // Server log mein sirf naam + message; request body/tokens kabhi nahi
      const err = e as Error;
      console.error("[api-error]", err?.name, err?.message);
      return json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

/** Body size limit stream parhte waqt enforce (PRD 7.3 #18). */
export async function readJson<S extends z.ZodType>(req: Request, schema: S, maxBytes: number): Promise<z.infer<S>> {
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > maxBytes) throw errors.tooLarge();
  const ct = req.headers.get("content-type") ?? "";
  if (!ct.toLowerCase().startsWith("application/json")) throw errors.badRequest("Expected JSON");
  if (!req.body) throw errors.badRequest();

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw errors.tooLarge();
    }
    chunks.push(value);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw errors.badRequest("Malformed JSON");
  }
  const result = schema.safeParse(parsed);
  if (!result.success) {
    const first = result.error.issues[0];
    const field = first?.path?.length ? `${first.path.join(".")}: ` : "";
    throw errors.badRequest(`${field}${first?.message ?? "Invalid input"}`);
  }
  return result.data;
}

export function clientIp(req: Request): string {
  // Vercel x-forwarded-for set karta hai; pehla hissa client
  const xff = req.headers.get("x-forwarded-for");
  return (xff?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown").slice(0, 64);
}

/**
 * CSRF (PRD 7.2 #15): state badalne wali admin requests par Origin header lazmi
 * aur apni domain ka hona chahiye. SameSite cookies doosri deewar.
 */
export function assertSameOrigin(req: Request): void {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return;
  const origin = req.headers.get("origin");
  const allowed = new URL(env().APP_URL).origin;
  if (!origin || origin !== allowed) throw errors.forbidden();
}
