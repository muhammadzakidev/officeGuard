import { z } from "zod";
import { requireAgent } from "@/lib/agent-auth";
import { db } from "@/lib/db";
import { handle, json, readJson } from "@/lib/http";
import { createQuarantineUploadUrl } from "@/lib/storage";
import { enforce, LIMITS } from "@/lib/rate-limit";

const schema = z
  .object({
    trigger: z.enum(["CHAT_APP", "PAYMENT", "CLIPBOARD", "WATCHLIST"]),
    contentType: z.enum(["image/webp", "image/png", "image/jpeg"]).default("image/webp"),
    capturedAt: z.iso.datetime({ offset: true }),
    isPayment: z.boolean().default(false),
  })
  .strict();

const EXT_MAP = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
} as const;

export const POST = handle(async (req: Request) => {
  const laptop = await requireAgent(req);
  await enforce(`agent:${laptop.laptopId}`, LIMITS.agentApi.limit, LIMITS.agentApi.windowSec);

  const body = await readJson(req, schema, 2048);
  const screenshotId = crypto.randomUUID();
  const ext = EXT_MAP[body.contentType];
  // Server-generated storage key — user ke diye naam par kabhi bharosa nahi (PRD 7.3 #22)
  const quarantineKey = `${laptop.companyId}/${laptop.laptopId}/${screenshotId}.${ext}`;

  await db.screenshot.create({
    data: {
      id: screenshotId,
      companyId: laptop.companyId,
      laptopId: laptop.laptopId,
      quarantineKey,
      trigger: body.trigger,
      capturedAt: new Date(body.capturedAt),
      isPayment: body.isPayment || body.trigger === "PAYMENT",
      processingStatus: "PENDING",
    },
  });

  const uploadUrl = await createQuarantineUploadUrl({
    key: quarantineKey,
  });

  return json({ screenshotId, uploadUrl, expiresInSeconds: 300 });
});
