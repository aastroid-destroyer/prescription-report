import { Router, type NextFunction, type Request, type Response } from "express";
import { uploadImageMiddleware } from "../middleware/upload.middleware.js";
import {
  DEMO_PRESETS,
  MediSafeCheckRequestSchema,
  SUPPORTED_CONDITIONS,
} from "../schemas/medisafe.schema.js";
import { searchBrands } from "../services/formulary.service.js";
import { checkMedicineSafety } from "../services/medisafe.service.js";

export const medisafeRouter = Router();

function optionalImageUpload(req: Request, res: Response, next: NextFunction): void {
  if (req.is("multipart/form-data")) {
    uploadImageMiddleware.single("image")(req, res, next);
    return;
  }
  next();
}

function parseStringArrayField(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => (typeof item === "string" ? item.trim() : String(item).trim()))
      .filter(Boolean);
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => (typeof item === "string" ? item.trim() : String(item).trim()))
            .filter(Boolean);
        }
      } catch {
        // Fall through to comma-separated parsing
      }
    }
    return trimmed
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return [];
}

async function handleCheckMedicine(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const parsedRequest = MediSafeCheckRequestSchema.parse({
      brandQuery:
        typeof body.brandQuery === "string" ? body.brandQuery : undefined,
      activeMeds: parseStringArrayField(body.activeMeds),
      conditions: parseStringArrayField(body.conditions),
    });

    const result = await checkMedicineSafety({
      image: req.file
        ? {
            buffer: req.file.buffer,
            mimeType: req.file.mimetype,
          }
        : undefined,
      brandQuery: parsedRequest.brandQuery,
      activeMeds: parsedRequest.activeMeds,
      conditions: parsedRequest.conditions,
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
}

export const checkMedicineHandlers = [optionalImageUpload, handleCheckMedicine];

medisafeRouter.get("/brands", (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q : undefined;
  const limitRaw =
    typeof req.query.limit === "string"
      ? Number.parseInt(req.query.limit, 10)
      : 50;
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? limitRaw : 50;

  const brands = searchBrands(q, limit);
  res.json({
    success: true,
    data: {
      brands,
      total: brands.length,
      conditions: SUPPORTED_CONDITIONS,
    },
  });
});

medisafeRouter.get("/presets", (_req, res) => {
  res.json({
    success: true,
    data: {
      presets: DEMO_PRESETS,
      conditions: SUPPORTED_CONDITIONS,
    },
  });
});

medisafeRouter.post("/check", ...checkMedicineHandlers);
