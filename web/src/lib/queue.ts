import "server-only";
import { PgBoss } from "pg-boss";
import { env } from "./env";

export const QUEUES = {
  OCR_HIGH: "ocr-high",
  OCR_NORMAL: "ocr-normal",
} as const;

export interface OcrJobPayload {
  screenshotId: string;
  companyId: string;
  laptopId: string;
}

let boss: PgBoss | null = null;
let started = false;

export async function getQueue(): Promise<PgBoss> {
  if (!boss) {
    boss = new PgBoss(env().DATABASE_URL);
    boss.on("error", (err) => console.error("[pg-boss]", err.message));
  }
  if (!started) {
    await boss.start();
    await boss.createQueue(QUEUES.OCR_HIGH);
    await boss.createQueue(QUEUES.OCR_NORMAL);
    started = true;
  }
  return boss;
}

export async function enqueueOcrJob(payload: OcrJobPayload, highPriority: boolean): Promise<void> {
  const q = await getQueue();
  await q.send(highPriority ? QUEUES.OCR_HIGH : QUEUES.OCR_NORMAL, payload, {
    retryLimit: 3,
    retryDelay: 15,
  });
}
