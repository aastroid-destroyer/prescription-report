import { Router } from "express";
import { env } from "../config/env.js";
import { isGeminiConfigured } from "../services/gemini.service.js";
import { THRESHOLDS_V1 } from "../services/hematoscan/riskStratifier.js";
import { getStorageInfo, historyStore } from "../services/history.service.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res, next) => {
  try {
    const storageInfo = getStorageInfo();
    let storageReady = false;
    try {
      storageReady = await historyStore.checkHealth();
    } catch (err) {
      console.error("[Health] Storage check failed:", err);
      storageReady = false;
    }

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
        hematoscan: {
          thresholdsVersion: THRESHOLDS_V1.version,
        },
        storage: {
          driver: storageInfo.driver,
          sqlitePath: storageInfo.location,
          ready: storageReady,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});
