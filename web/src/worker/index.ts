import "dotenv/config";
import { processScreenshot } from "@/lib/process-screenshot";
import { getQueue, QUEUES, type OcrJobPayload } from "@/lib/queue";

async function main() {
  const boss = await getQueue();
  console.log("[officeguard-worker] Started. Listening on", QUEUES.OCR_HIGH, "and", QUEUES.OCR_NORMAL);

  await boss.work<OcrJobPayload>(QUEUES.OCR_HIGH, { batchSize: 1 }, async (jobs) => {
    for (const job of jobs) await processScreenshot(job.data);
  });

  await boss.work<OcrJobPayload>(QUEUES.OCR_NORMAL, { batchSize: 1 }, async (jobs) => {
    for (const job of jobs) await processScreenshot(job.data);
  });
}

main().catch((e) => {
  console.error("[worker-fatal]", e);
  process.exit(1);
});
