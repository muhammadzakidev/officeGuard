import "server-only";
import argon2 from "argon2";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AdminRole } from "@/generated/prisma/client";
import { audit } from "./audit";
import { randomToken, sha256 } from "./crypto";
import { db } from "./db";
import { env, isProd } from "./env";
import { errors } from "./http";

export const ACCESS_COOKIE = "og_access";
export const REFRESH_COOKIE = "og_refresh";

const ACCESS_TTL_SEC = 15 * 60; // 15 min (PRD 7.1 #4)
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface SessionAdmin {
  adminId: string;
  companyId: string | null;
  role: AdminRole;
  email: string;
  sessionId: string;
}

/** Password policy: kam az kam 12 chars, upper, lower, digit, symbol (PRD 7.1 #8). */
export function validatePasswordStrength(password: string): string | null {
  if (password.length < 12) return "Password must be at least 12 characters";
  if (!/[a-z]/.test(password)) return "Password needs a lowercase letter";
  if (!/[A-Z]/.test(password)) return "Password needs an uppercase letter";
  if (!/\d/.test(password)) return "Password needs a number";
  if (!/[^A-Za-z0-9]/.test(password)) return "Password needs a special character";
  return null;
}

/** Argon2id hashing with unique random salt (PRD 7.1 #1). */
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

function jwtSecretKey(): Uint8Array {
  return Buffer.from(env().JWT_ACCESS_SECRET, "base64");
}

export async function signAccessToken(payload: SessionAdmin): Promise<string> {
  return new SignJWT({
    sub: payload.adminId,
    cid: payload.companyId,
    role: payload.role,
    email: payload.email,
    sid: payload.sessionId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(jwtSecretKey());
}

export async function verifyAccessToken(token: string): Promise<SessionAdmin | null> {
  try {
    const { payload } = await jwtVerify(token, jwtSecretKey(), {
      algorithms: ["HS256"],
    });
    if (
      typeof payload.sub !== "string" ||
      typeof payload.role !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.sid !== "string"
    ) {
      return null;
    }
    const role = payload.role as AdminRole;
    if (role !== "SUPER_ADMIN" && role !== "COMPANY_ADMIN") return null;
    const companyId = typeof payload.cid === "string" ? payload.cid : null;
    // Super Admin rule: companyId MUST be null for SUPER_ADMIN and non-null for COMPANY_ADMIN
    if (role === "SUPER_ADMIN" && companyId !== null) return null;
    if (role === "COMPANY_ADMIN" && !companyId) return null;

    return {
      adminId: payload.sub,
      companyId,
      role,
      email: payload.email,
      sessionId: payload.sid,
    };
  } catch {
    return null;
  }
}

export async function setAuthCookies(accessToken: string, refreshToken: string): Promise<void> {
  const store = await cookies();
  const secure = isProd();
  store.set(ACCESS_COOKIE, accessToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: ACCESS_TTL_SEC,
  });
  store.set(REFRESH_COOKIE, refreshToken, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: Math.floor(REFRESH_TTL_MS / 1000),
  });
}

export async function clearAuthCookies(): Promise<void> {
  const store = await cookies();
  store.delete(ACCESS_COOKIE);
  store.set(REFRESH_COOKIE, "", {
    httpOnly: true,
    secure: isProd(),
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 0,
  });
}

/**
 * Login par naya session + familyId banata hai (PRD 7.2 #10-12).
 * Purana session id kabhi reuse nahi hota.
 */
export async function createSessionForAdmin(params: {
  adminId: string;
  companyId: string | null;
  role: AdminRole;
  email: string;
  ip: string;
  userAgent: string;
}): Promise<{ accessToken: string; refreshToken: string; sessionId: string }> {
  const refreshToken = randomToken(32);
  const refreshTokenHash = sha256(refreshToken);
  const familyId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  const session = await db.session.create({
    data: {
      adminId: params.adminId,
      refreshTokenHash,
      familyId,
      expiresAt,
      ip: params.ip,
      userAgent: params.userAgent.slice(0, 512),
    },
  });

  const accessToken = await signAccessToken({
    adminId: params.adminId,
    companyId: params.companyId,
    role: params.role,
    email: params.email,
    sessionId: session.id,
  });

  return { accessToken, refreshToken, sessionId: session.id };
}

/**
 * Refresh token rotation + reuse detection (PRD 7.2 #11).
 * Agar purana (revoked) refresh token dobara use ho to poora session family revoke + audit log.
 */
export async function rotateRefreshToken(
  rawRefreshToken: string,
  ip: string,
  userAgent: string,
): Promise<{ accessToken: string; refreshToken: string; admin: SessionAdmin }> {
  const hash = sha256(rawRefreshToken);
  const existing = await db.session.findUnique({
    where: { refreshTokenHash: hash },
    include: { admin: true },
  });

  if (!existing) throw errors.unauthorized();

  // Reuse detected! Revoke entire family immediately
  if (existing.revokedAt) {
    await db.session.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await audit({
      companyId: existing.admin.companyId,
      actorAdminId: existing.adminId,
      action: "session.reuse_detected",
      targetType: "session_family",
      targetId: existing.familyId,
      ip,
    });
    throw errors.unauthorized();
  }

  if (existing.expiresAt <= new Date()) {
    await db.session.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
    });
    throw errors.unauthorized();
  }

  const newRefresh = randomToken(32);
  const newHash = sha256(newRefresh);
  const newExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  const created = await db.$transaction(async (tx) => {
    const next = await tx.session.create({
      data: {
        adminId: existing.adminId,
        refreshTokenHash: newHash,
        familyId: existing.familyId,
        expiresAt: newExpiresAt,
        ip,
        userAgent: userAgent.slice(0, 512),
      },
    });
    await tx.session.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), replacedById: next.id },
    });
    return next;
  });

  const adminInfo: SessionAdmin = {
    adminId: existing.admin.id,
    companyId: existing.admin.companyId,
    role: existing.admin.role,
    email: existing.admin.email,
    sessionId: created.id,
  };
  const accessToken = await signAccessToken(adminInfo);
  return { accessToken, refreshToken: newRefresh, admin: adminInfo };
}

/**
 * Current admin from cookie + server-side session revocation check.
 * Logout ke baad turant 401/null aayega (15 min wait nahi).
 */
export async function getSessionAdmin(): Promise<SessionAdmin | null> {
  const store = await cookies();
  const token = store.get(ACCESS_COOKIE)?.value;
  if (!token) return null;

  const claims = await verifyAccessToken(token);
  if (!claims) return null;

  const session = await db.session.findUnique({
    where: { id: claims.sessionId },
    select: { revokedAt: true, expiresAt: true },
  });
  if (!session || session.revokedAt || session.expiresAt <= new Date()) {
    return null;
  }
  return claims;
}

/** API routes ke liye: login lazmi (401). */
export async function requireAdmin(): Promise<SessionAdmin> {
  const admin = await getSessionAdmin();
  if (!admin) throw errors.unauthorized();
  return admin;
}

/** Sirf Super Admin routes (companies & plans) ke liye (403). */
export async function requireSuperAdmin(): Promise<SessionAdmin> {
  const admin = await requireAdmin();
  if (admin.role !== "SUPER_ADMIN" || admin.companyId !== null) {
    throw errors.forbidden();
  }
  return admin;
}

/**
 * Company-scoped routes ke liye (PRD 5 Super Admin rule & 7.1 #7 IDOR).
 * Super Admin agar company route par aaye to NULL company_id se "sab companies" kabhi nahi khulega — reject hoga.
 */
export async function requireCompanyAdmin(): Promise<SessionAdmin & { companyId: string }> {
  const admin = await requireAdmin();
  if (admin.role !== "COMPANY_ADMIN" || !admin.companyId) {
    throw errors.forbidden();
  }
  return { ...admin, companyId: admin.companyId };
}

/** Server Components ke liye: login page par redirect. */
export async function requireAdminPage(): Promise<SessionAdmin> {
  const admin = await getSessionAdmin();
  if (!admin) redirect("/login");
  return admin;
}
