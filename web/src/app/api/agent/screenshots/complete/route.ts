import { z } from "zod";
import { requireAgent } from "@/lib/agent-auth";
import { db } from "@/lib/db";
import { errors, handle, json, readJson } from "@/lib/http";
import { enqueueOcrJob } from "@/lib/queue";
import { enforce, LIMITS } from "@/lib/rate-limit";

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
    select: { id: true, trigger: true },
  });
  if (!shot) throw errors.notFound();

  const highPriority = shot.trigger !== "CHAT_APP";
  await enqueueOcrJob(
    {
      screenshotId: shot.id,
      companyId: laptop.companyId,
      laptopId: laptop.laptopId,
    },
    highPriority,
  );

  return json({ ok: true, queued: true });
});
