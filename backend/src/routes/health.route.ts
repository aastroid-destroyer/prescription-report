import { Router } from "express";
import { env } from "../config/env.js";
import {
  getFormularyCount,
  getRulesCount,
} from "../services/formulary.service.js";
import { isGeminiConfigured } from "../services/gemini.service.js";
import { THRESHOLDS_V1 } from "../services/hematoscan/riskStratifier.js";

export const healthRouter = Router();

healthRouter.get("/", (_req, res, next) => {
  try {
    res.json({
      success: true,
      data: {
        status: "ok",
        service: "rxbangla-backend",
        timestamp: new Date().toISOString(),
        gemini: {
          configured: isGeminiConfigured(),
          model: env.GEMINI_MODEL,
        },
        medisafe: {
          formularyCount: getFormularyCount(),
          rulesCount: getRulesCount(),
        },
        hematoscan: {
          thresholdsVersion: THRESHOLDS_V1.version,
        },
        storage: {
          sqlitePath: env.SQLITE_PATH,
          ready: true,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});
