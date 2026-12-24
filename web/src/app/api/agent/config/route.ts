import { requireAgent } from "@/lib/agent-auth";
import { getCompanySettings } from "@/lib/company-settings";
import { handle, json } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const GET = handle(async (req: Request) => {
  const laptop = await requireAgent(req);
  await enforce(`agent:${laptop.laptopId}`, LIMITS.agentApi.limit, LIMITS.agentApi.windowSec);

  const settings = await getCompanySettings(laptop.companyId);
  return json({
    mode: laptop.mode,
    watchlist: laptop.watchlist,
    screenshotIntervalSec: laptop.watchlist
      ? Math.min(20, settings.screenshotIntervalSec)
      : settings.screenshotIntervalSec,
    paymentDomains: settings.paymentDomains,
    triggerApps: settings.triggerApps,
  });
});
