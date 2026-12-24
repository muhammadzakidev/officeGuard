import "server-only";
import { evaluateTextForCompany } from "@/lib/alerts";
import { db } from "@/lib/db";
import {
  deleteQuarantineObject,
  downloadQuarantineObject,
  uploadEvidenceObject,
} from "@/lib/storage";
import { ocrAndMaskImage } from "@/worker/mask-image";

export interface ProcessScreenshotResult {
  processed: boolean;
  alertsCreated: number;
  keptEvidence: boolean;
}

/**
 * Single screenshot OCR + masking + whitelist check + immediate quarantine delete.
 * Works both inline on Vercel (/api/agent/screenshots/complete) and in the optional VPS worker.
 */
export async function processScreenshot(params: {
  screenshotId: string;
  companyId: string;
}): Promise<ProcessScreenshotResult> {
  const shot = await db.screenshot.findFirst({
    where: { id: params.screenshotId, companyId: params.companyId },
    include: { laptop: { select: { name: true } } },
  });
  if (!shot || !shot.quarantineKey) {
    return { processed: false, alertsCreated: 0, keptEvidence: false };
  }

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
      const dedupeKey = `sensitive:${shot.laptopId}:${summary.slice(0, 80)}`;
      const recentSensitive = await db.alert.findFirst({
        where: {
          companyId: shot.companyId,
          dedupeKey,
          createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
        },
        select: { id: true },
      });
      if (!recentSensitive) {
        await db.alert.create({
          data: {
            companyId: shot.companyId,
            laptopId: shot.laptopId,
            type: "SENSITIVE_DATA",
            severity: "WARNING",
            message: `Sensitive data masked in screenshot: ${summary}`,
            dedupeKey,
          },
        });
      }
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
    const shouldKeepEvidence = evalRes.alertsCreated > 0 || sensitiveDetected.length > 0;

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

    return {
      processed: true,
      alertsCreated: evalRes.alertsCreated,
      keptEvidence: shouldKeepEvidence,
    };
  } catch (err) {
    console.error("[ocr-process-error]", shot.id, (err as Error).message);
    await db.screenshot.update({
      where: { id: shot.id },
      data: { processingStatus: "FAILED", quarantineKey: null },
    });
    await deleteQuarantineObject(qKey).catch(() => {});
    throw err;
  }
}
