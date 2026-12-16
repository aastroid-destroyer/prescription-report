import { Router } from "express";
import { env } from "../config/env.js";
import { isGeminiConfigured } from "../services/gemini.service.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res, next) => {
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
