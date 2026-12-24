import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import sharp from "sharp";
import { db } from "./db";
import { downloadEvidenceObject, uploadEvidenceObject } from "./storage";

/**
 * Generates an Evidence Pack PDF for an alert (PRD 3.7).
 * Never embeds unmasked card/CNIC/OTP — uses only masked screenshots and masked text.
 */
export async function generateEvidencePackPdf(params: {
  companyId: string;
  alertId: string;
  createdById: string;
}): Promise<{ id: string; storageKey: string }> {
  const alert = await db.alert.findFirst({
    where: { id: params.alertId, companyId: params.companyId },
    include: {
      company: { select: { name: true } },
      laptop: { select: { id: true, name: true, agentLabel: true } },
    },
  });
  if (!alert) throw new Error("Alert not found");

  const windowStart = new Date(alert.createdAt.getTime() - 5 * 60 * 1000);
  const windowEnd = new Date(alert.createdAt.getTime() + 5 * 60 * 1000);

  const [events, screenshots] = await Promise.all([
    alert.laptopId
      ? db.event.findMany({
          where: {
            companyId: params.companyId,
            laptopId: alert.laptopId,
            startedAt: { gte: windowStart, lte: windowEnd },
          },
          orderBy: { startedAt: "asc" },
          take: 15,
          select: { type: true, appName: true, windowTitle: true, startedAt: true },
        })
      : Promise.resolve([]),
    alert.laptopId
      ? db.screenshot.findMany({
          where: {
            companyId: params.companyId,
            laptopId: alert.laptopId,
            processingStatus: "PROCESSED",
            storageKey: { not: null },
            capturedAt: { gte: windowStart, lte: windowEnd },
          },
          orderBy: { capturedAt: "asc" },
          take: 3,
          select: { id: true, storageKey: true, capturedAt: true, trigger: true },
        })
      : Promise.resolve([]),
  ]);

  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);

  let page = doc.addPage([595, 842]); // A4
  let y = 800;

  const drawLine = (text: string, size = 10, bold = false, color = rgb(0.1, 0.1, 0.12)) => {
    if (y < 60) {
      page = doc.addPage([595, 842]);
      y = 800;
    }
    page.drawText(text.slice(0, 95), { x: 45, y, size, font: bold ? fontBold : font, color });
    y -= size + 6;
  };

  drawLine("OFFICEGUARD — EVIDENCE PACK", 16, true, rgb(0.05, 0.45, 0.3));
  drawLine(`Generated: ${new Date().toISOString()}`, 9, false, rgb(0.4, 0.4, 0.45));
  y -= 8;

  drawLine(`Company: ${alert.company.name}`, 11, true);
  drawLine(`Laptop: ${alert.laptop?.name ?? "Unknown"} (${alert.laptop?.agentLabel ?? "-"})`, 10);
  drawLine(`Alert ID: ${alert.id}`, 9);
  drawLine(`Alert Time: ${alert.createdAt.toISOString()}`, 10);
  drawLine(`Severity / Type: ${alert.severity} / ${alert.type}`, 10, true, rgb(0.75, 0.1, 0.1));
  drawLine(`Summary: ${alert.message}`, 10);
  y -= 10;

  drawLine("Timeline (+/- 5 min):", 12, true);
  if (events.length === 0) {
    drawLine("  No events recorded in window.", 9);
  } else {
    for (const ev of events) {
      drawLine(
        `  [${ev.startedAt.toISOString().slice(11, 19)}] ${ev.type} — ${ev.appName ?? ""} ${ev.windowTitle ?? ""}`,
        8.5,
      );
    }
  }

  for (const shot of screenshots) {
    if (!shot.storageKey) continue;
    try {
      const webpBuf = await downloadEvidenceObject(shot.storageKey);
      const pngBuf = await sharp(webpBuf).png().toBuffer();
      const img = await doc.embedPng(pngBuf);
      const scaled = img.scaleToFit(505, 320);

      page = doc.addPage([595, 842]);
      y = 800;
      drawLine(
        `Screenshot (${shot.trigger}) — ${shot.capturedAt.toISOString()}`,
        10,
        true,
      );
      page.drawImage(img, {
        x: 45,
        y: y - scaled.height - 10,
        width: scaled.width,
        height: scaled.height,
      });
    } catch {
      // Skip unreadable image without failing whole pack
    }
  }

  const pdfBytes = await doc.save();
  const packId = crypto.randomUUID();
  const storageKey = `${params.companyId}/evidence-packs/${packId}.pdf`;
  await uploadEvidenceObject(storageKey, pdfBytes, "application/pdf");

  const pack = await db.evidencePack.create({
    data: {
      id: packId,
      companyId: params.companyId,
      laptopId: alert.laptopId,
      alertId: alert.id,
      storageKey,
      createdById: params.createdById,
    },
    select: { id: true, storageKey: true },
  });

  return { id: pack.id, storageKey: pack.storageKey ?? storageKey };
}
