import { requireAgent } from "@/lib/agent-auth";
import { db } from "@/lib/db";
import { handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const POST = handle(async (req: Request) => {
  const laptop = await requireAgent(req);
  await enforce(`agent:${laptop.laptopId}`, LIMITS.agentApi.limit, LIMITS.agentApi.windowSec);

  const agentVersion = req.headers.get("x-agent-version") ?? undefined;
  await db.laptop.update({
    where: { id: laptop.laptopId },
    data: { lastSeenAt: new Date(), ...(agentVersion ? { agentVersion } : {}) },
  });

  return json({ ok: true, mode: laptop.mode, watchlist: laptop.watchlist });
});
