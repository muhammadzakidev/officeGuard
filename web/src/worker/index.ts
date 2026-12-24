import "dotenv/config";
import { evaluateTextForCompany } from "@/lib/alerts";
import { db } from "@/lib/db";
import { getQueue, QUEUES, type OcrJobPayload } from "@/lib/queue";
import {
  deleteQuarantineObject,
  downloadQuarantineObject,
  uploadEvidenceObject,
} from "@/lib/storage";
import { ocrAndMaskImage } from "./mask-image";

async function processOcrJob(payload: OcrJobPayload): Promise<void> {
  const shot = await db.screenshot.findFirst({
    where: { id: payload.screenshotId, companyId: payload.companyId },
    include: { laptop: { select: { name: true } } },
  });
  if (!shot || !shot.quarantineKey) return;

  const qKey = shot.quarantineKey;
  try {
    const rawBuf = await downloadQuarantineObject(qKey);
    const { maskedWebp, ocrTextMasked, sensitiveDetected } = await ocrAndMaskImage(rawBuf);

    // Asal unmasked image foran delete (PRD 3.5)
    await deleteQuarantineObject(qKey);

    if (sensitiveDetected.length > 0) {
      const summary = sensitiveDetected
        .map((s) => (s.last4 ? `${s.kind} ****${s.last4}` : s.kind))
        .join(", ");
      await db.alert.create({
        data: {
          companyId: shot.companyId,
          laptopId: shot.laptopId,
          type: "SENSITIVE_DATA",
          severity: "WARNING",
          message: `Sensitive data masked in screenshot: ${summary}`,
        },
      });
    }

    const evalRes = await evaluateTextForCompany({
      companyId: shot.companyId,
      laptopId: shot.laptopId,
      laptopName: shot.laptop.name,
      text: ocrTextMasked,
      screenshotId: shot.id,
    });

    // Evidence bucket mein screenshot sirf tab save hoga jab:
    // koi unmatched/ajnabi account number mila ho (RED ALERT) ya sensitive data mask hua ho
    const shouldKeepEvidence =
      evalRes.alertsCreated > 0 || sensitiveDetected.length > 0;

    let evidenceKey: string | null = null;
    if (shouldKeepEvidence) {
      evidenceKey = `${shot.companyId}/${shot.laptopId}/${shot.id}.webp`;
      await uploadEvidenceObject(evidenceKey, maskedWebp, "image/webp");
    }

    await db.screenshot.update({
      where: { id: shot.id },
      data: {
        storageKey: evidenceKey,
        quarantineKey: null,
        ocrTextMasked: ocrTextMasked.slice(0, 8000),
        processingStatus: "PROCESSED",
      },
    });
  } catch (err) {
    console.error("[worker-ocr-error]", shot.id, (err as Error).message);
    await db.screenshot.update({
      where: { id: shot.id },
      data: { processingStatus: "FAILED", quarantineKey: null },
    });
    // Fail honay par bhi quarantine image delete karein (PRD 3.5)
    await deleteQuarantineObject(qKey).catch(() => {});
    throw err;
  }
}

async function main() {
  const boss = await getQueue();
  console.log("[officeguard-worker] Started. Listening on", QUEUES.OCR_HIGH, "and", QUEUES.OCR_NORMAL);

  await boss.work<OcrJobPayload>(QUEUES.OCR_HIGH, { batchSize: 1 }, async (jobs) => {
    for (const job of jobs) await processOcrJob(job.data);
  });

  await boss.work<OcrJobPayload>(QUEUES.OCR_NORMAL, { batchSize: 1 }, async (jobs) => {
    for (const job of jobs) await processOcrJob(job.data);
  });
}

main().catch((e) => {
  console.error("[worker-fatal]", e);
  process.exit(1);
});
