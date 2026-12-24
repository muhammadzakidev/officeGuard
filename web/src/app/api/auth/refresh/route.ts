import { cookies } from "next/headers";
import { REFRESH_COOKIE, rotateRefreshToken, setAuthCookies } from "@/lib/auth";
import { assertSameOrigin, clientIp, errors, handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const POST = handle(async (req: Request) => {
  assertSameOrigin(req);
  const ip = clientIp(req);
  await enforce(`refresh:ip:${ip}`, LIMITS.refresh.limit, LIMITS.refresh.windowSec);

  const store = await cookies();
  const raw = store.get(REFRESH_COOKIE)?.value;
  if (!raw) throw errors.unauthorized();

  const { accessToken, refreshToken, admin } = await rotateRefreshToken(
    raw,
    ip,
    req.headers.get("user-agent") ?? "",
  );
  await setAuthCookies(accessToken, refreshToken);

  return json({
    admin: {
      id: admin.adminId,
      email: admin.email,
      role: admin.role,
      companyId: admin.companyId,
    },
  });
});
