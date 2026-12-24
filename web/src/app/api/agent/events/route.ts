import { z } from "zod";
import { requireAgent } from "@/lib/agent-auth";
import { evaluateTextForCompany } from "@/lib/alerts";
import { db } from "@/lib/db";
import { maskSensitiveText } from "@/lib/detect";
import { handle, json, readJson } from "@/lib/http";
import { enforce, LIMITS } from "@/lib/rate-limit";

const eventSchema = z
  .object({
    type: z.enum(["APP_SWITCH", "PAYMENT_SITE", "CLIPBOARD", "IDLE"]),
    appName: z.string().max(200).optional(),
    windowTitle: z.string().max(500).optional(),
    domain: z.string().max(253).optional(),
    // Clipboard sirf tab jab account pattern mile; server par mask + evaluate hota hai, raw store nahi
    clipboardText: z.string().max(1000).optional(),
    startedAt: z.iso.datetime({ offset: true }),
    endedAt: z.iso.datetime({ offset: true }).optional(),
  })
  .strict();

const batchSchema = z
  .object({
    events: z.array(eventSchema).min(1).max(100),
  })
  .strict();

export const POST = handle(async (req: Request) => {
  const laptop = await requireAgent(req);
  await enforce(`agent:${laptop.laptopId}`, LIMITS.agentApi.limit, LIMITS.agentApi.windowSec);

  const body = await readJson(req, batchSchema, 64 * 1024);

  const laptopRow = await db.laptop.findUnique({
    where: { id: laptop.laptopId },
    select: { name: true },
  });

  // Store events (never store raw clipboardText!)
  await db.event.createMany({
    data: body.events.map((ev) => ({
      companyId: laptop.companyId,
      laptopId: laptop.laptopId,
      type: ev.type,
      appName: ev.appName ?? null,
      windowTitle: ev.windowTitle ? maskSensitiveText(ev.windowTitle).slice(0, 500) : null,
      domain: ev.domain ?? null,
      startedAt: new Date(ev.startedAt),
      endedAt: ev.endedAt ? new Date(ev.endedAt) : null,
    })),
  });

  // Evaluate clipboard events immediately for fast <1m RED ALERT + Prevention Mode warning
  let alertsCreated = 0;
  const preventionWarnings: Array<{ last4: string; message: string }> = [];

  for (const ev of body.events) {
    if (ev.type === "CLIPBOARD" && ev.clipboardText) {
      const res = await evaluateTextForCompany({
        companyId: laptop.companyId,
        laptopId: laptop.laptopId,
        laptopName: laptopRow?.name ?? "Laptop",
        text: ev.clipboardText,
      });
      alertsCreated += res.alertsCreated;
      if (laptop.mode === "PREVENTION") {
        for (const l4 of res.unmatchedLast4) {
          preventionWarnings.push({
            last4: l4,
            message: `WARNING: Account ****${l4} company ka official account nahi hai!`,
          });
        }
      }
    }
  }

  return json({ ok: true, count: body.events.length, alertsCreated, preventionWarnings });
});
