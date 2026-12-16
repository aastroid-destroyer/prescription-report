import cors from "cors";
import express from "express";
import { env } from "./config/env.js";
import { errorMiddleware } from "./middleware/error.middleware.js";
import { decodeRouter } from "./routes/decode.route.js";
import { healthRouter } from "./routes/health.route.js";
import {
  hematoscanRouter,
  screenHematologyHandlers,
} from "./routes/hematoscan.route.js";
import { historyRouter } from "./routes/history.route.js";
import { ttsRouter } from "./routes/tts.route.js";

function buildAllowedOrigins(): string[] {
  const origins = new Set(
    env.CORS_ORIGIN.split(",")
      .map((o) => o.trim())
      .filter(Boolean)
  );

  for (const host of [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ]) {
    const trimmed = host?.trim();
    if (trimmed) {
      origins.add(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);
    }
  }

  return Array.from(origins);
}

export function createApp() {
  const app = express();

  const allowedOrigins = buildAllowedOrigins();

  app.use(
    cors({
      origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
      credentials: true,
    })
  );

  app.use(express.json({ limit: "10mb" }));

  app.use("/api/health", healthRouter);
  app.use("/api/decode", decodeRouter);
  app.use("/api/history", historyRouter);
  app.use("/api/tts", ttsRouter);
  app.use("/api/hematoscan", hematoscanRouter);
  app.post("/api/screen-hematology", ...screenHematologyHandlers);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "API route not found.",
        messageBn: "অনুরোধকৃত API ঠিকানা পাওয়া যায়নি।",
      },
    });
  });

  app.use(errorMiddleware);

  return app;
}

export const app = createApp();

export default app;
