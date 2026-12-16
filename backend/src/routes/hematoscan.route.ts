import { metric } from "@vercel/functions";
import { Router, type NextFunction, type Request, type Response } from "express";
import { ZodError } from "zod";
import { uploadScreeningImagesMiddleware } from "../middleware/upload.middleware.js";
import { HematoScanRequestSchema } from "../schemas/hematoscan.schema.js";
import { THRESHOLDS_V1 } from "../services/hematoscan/riskStratifier.js";
import { screenHematology, type HematoScanImage } from "../services/hematoscan.service.js";
import { AppError } from "../utils/errors.js";

export const hematoscanRouter = Router();

const IMAGE_FIELD = /^(raw|calibrated)_(\d)$/;

function optionalImagesUpload(req: Request, res: Response, next: NextFunction): void {
  if (req.is("multipart/form-data")) {
    uploadScreeningImagesMiddleware.any()(req, res, next);
    return;
  }
  next();
}

function parsePayload(req: Request): unknown {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (typeof body.payload === "string") {
    try {
      return JSON.parse(body.payload) as unknown;
    } catch {
      throw new AppError(
        400,
        "INVALID_PAYLOAD",
        "Field 'payload' must be valid JSON.",
        "অনুরোধের তথ্য সঠিক ফরম্যাটে নেই।"
      );
    }
  }
  return body;
}

async function handleScreenHematology(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const startedAt = performance.now();
  try {
    const parsed = HematoScanRequestSchema.parse(parsePayload(req));

    const files = Array.isArray(req.files) ? req.files : [];
    const images: HematoScanImage[] = [];
    for (const file of files) {
      const match = IMAGE_FIELD.exec(file.fieldname);
      if (!match) continue;
      const captureIndex = Number.parseInt(match[2], 10);
      if (captureIndex >= parsed.captures.length) continue;
      images.push({
        captureIndex,
        kind: match[1] as "raw" | "calibrated",
        buffer: file.buffer,
        mimeType: file.mimetype,
      });
    }

    const result = await screenHematology({
      captures: parsed.captures,
      symptoms: parsed.symptoms,
      images,
    });

    metric("hematoscan.screened", 1, {
      outcome: "success",
      tier: result.overallTier,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    metric("hematoscan.screened", 1, { outcome: "error" });
    if (err instanceof ZodError) {
      next(
        new AppError(
          400,
          "INVALID_SCREENING_INPUT",
          `Invalid screening input: ${err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`,
          "স্ক্রিনিংয়ের তথ্য সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।"
        )
      );
      return;
    }
    next(err);
  } finally {
    metric("hematoscan.duration_ms", performance.now() - startedAt);
  }
}

export const screenHematologyHandlers = [optionalImagesUpload, handleScreenHematology];

hematoscanRouter.post("/screen", ...screenHematologyHandlers);

hematoscanRouter.get("/config", (_req, res) => {
  res.json({
    success: true,
    data: {
      thresholds: THRESHOLDS_V1,
    },
  });
});
