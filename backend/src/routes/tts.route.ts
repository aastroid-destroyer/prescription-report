import { metric } from "@vercel/functions";
import { Router } from "express";
import { z } from "zod";
import { synthesizeBanglaSpeech } from "../services/tts.service.js";

export const ttsRouter = Router();

const SpeakRequestSchema = z.object({
  text: z.string().trim().min(1, "Text is required.").max(1800),
});

ttsRouter.post("/speak", async (req, res, next) => {
  const startedAt = performance.now();
  try {
    const { text } = SpeakRequestSchema.parse(req.body);
    const result = await synthesizeBanglaSpeech(text);

    metric("tts.synthesized", 1, {
      outcome: "success",
      provider: result.provider,
    });
    res.setHeader("Content-Type", result.mimeType);
    res.setHeader("Content-Length", String(result.buffer.length));
    res.setHeader("X-TTS-Provider", result.provider);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.send(result.buffer);
  } catch (err) {
    metric("tts.synthesized", 1, { outcome: "error" });
    next(err);
  } finally {
    metric("tts.duration_ms", performance.now() - startedAt);
  }
});
