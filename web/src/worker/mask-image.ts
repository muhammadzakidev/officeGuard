import "server-only";
import sharp from "sharp";
import { createWorker, type Worker } from "tesseract.js";
import { findSensitive, maskSensitiveText } from "@/lib/detect";

/** Magic-bytes check (PRD 7.3 #22): sirf PNG, JPEG, WebP allow. */
export function isAllowedImageMagicBytes(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // WebP: RIFF....WEBP
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return true;
  }
  return false;
}

let ocrWorker: Worker | null = null;

async function getOcrWorker(): Promise<Worker> {
  if (!ocrWorker) {
    // Vercel serverless par sirf /tmp writable hota hai
    ocrWorker = await createWorker("eng", 1, { cachePath: "/tmp" });
  }
  return ocrWorker;
}

interface BBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * OCR karke card/CNIC/OTP ke bounding boxes blur karta hai (PRD 3.5).
 * Output: masked WebP buffer + masked OCR text.
 */
export async function ocrAndMaskImage(inputBuffer: Buffer): Promise<{
  maskedWebp: Buffer;
  ocrTextMasked: string;
  sensitiveDetected: Array<{ kind: string; last4: string }>;
}> {
  if (!isAllowedImageMagicBytes(inputBuffer)) {
    throw new Error("Invalid image magic bytes");
  }

  // Tesseract ko 150 DPI PNG input sab se reliable milta hai
  const pngBuffer = await sharp(inputBuffer).withMetadata({ density: 150 }).png().toBuffer();
  const worker = await getOcrWorker();
  const result = await worker.recognize(pngBuffer, {}, { blocks: true });

  const rawText = result.data.text ?? "";
  const sensitive = findSensitive(rawText);
  const ocrTextMasked = maskSensitiveText(rawText);

  const sensitiveDetected = sensitive.map((s) => ({
    kind: s.kind,
    last4: s.kind === "OTP" ? "" : s.raw.replace(/\D/g, "").slice(-4),
  }));

  // Collect bounding boxes for words that match sensitive digits
  const boxesToBlur: BBox[] = [];
  if (sensitive.length > 0 && result.data.blocks) {
    const sensitiveTokens = sensitive.flatMap((s) =>
      s.raw
        .split(/\s+/)
        .map((t) => t.replace(/[^A-Za-z0-9]/g, ""))
        .filter((t) => t.length >= 4),
    );
    for (const block of result.data.blocks) {
      for (const para of block.paragraphs) {
        for (const line of para.lines) {
          for (const word of line.words) {
            const clean = word.text.replace(/[^A-Za-z0-9]/g, "");
            if (clean.length >= 4 && sensitiveTokens.some((tok) => clean.includes(tok) || tok.includes(clean))) {
              boxesToBlur.push(word.bbox);
            }
          }
        }
      }
    }
  }

  let pipeline = sharp(inputBuffer);
  if (boxesToBlur.length > 0) {
    const meta = await pipeline.metadata();
    const imgW = meta.width ?? 1920;
    const imgH = meta.height ?? 1080;

    // Solid dark redaction boxes over sensitive digits (irreversible, blur se bhi zyada safe)
    const overlays = boxesToBlur.map((b) => {
      const left = Math.max(0, Math.floor(b.x0) - 6);
      const top = Math.max(0, Math.floor(b.y0) - 4);
      const width = Math.min(imgW - left, Math.max(12, Math.ceil(b.x1 - b.x0) + 12));
      const height = Math.min(imgH - top, Math.max(12, Math.ceil(b.y1 - b.y0) + 8));
      return {
        input: {
          create: {
            width,
            height,
            channels: 4 as const,
            background: { r: 15, g: 23, b: 42, alpha: 1 },
          },
        },
        left,
        top,
      };
    });

    pipeline = pipeline.composite(overlays);
  }

  const maskedWebp = await pipeline.webp({ quality: 78 }).toBuffer();
  return { maskedWebp, ocrTextMasked, sensitiveDetected };
}
