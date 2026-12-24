import { z } from "zod";
import { requireAgent } from "@/lib/agent-auth";
import { db } from "@/lib/db";
import { errors, handle, json, readJson } from "@/lib/http";
import { processScreenshot } from "@/lib/process-screenshot";
import { enforce, LIMITS } from "@/lib/rate-limit";

export const maxDuration = 60;

const schema = z
  .object({
    screenshotId: z.uuid(),
  })
  .strict();

export const POST = handle(async (req: Request) => {
  const laptop = await requireAgent(req);
  await enforce(`agent:${laptop.laptopId}`, LIMITS.agentApi.limit, LIMITS.agentApi.windowSec);

  const body = await readJson(req, schema, 1024);

  const shot = await db.screenshot.findFirst({
    where: {
      id: body.screenshotId,
      companyId: laptop.companyId,
      laptopId: laptop.laptopId,
      processingStatus: "PENDING",
    },
    select: { id: true },
  });
  if (!shot) throw errors.notFound();

  // Seedha Vercel serverless ke andar OCR + masking + quarantine delete (alag VPS worker ki zaroorat nahi)
  const result = await processScreenshot({
    screenshotId: shot.id,
    companyId: laptop.companyId,
  });

  return json({ ok: true, ...result });
});
