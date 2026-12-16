import { Router } from "express";
import { env } from "../config/env.js";
import { isGeminiConfigured } from "../services/gemini.service.js";
import { checkOllamaHealth } from "../services/ollama.service.js";

export const healthRouter = Router();

healthRouter.get("/", async (_req, res, next) => {
  try {
    const ollama = await checkOllamaHealth();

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
        ollama,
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
