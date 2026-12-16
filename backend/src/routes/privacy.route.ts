import { Router } from "express";
import { PrivacySummarizeRequestSchema } from "../schemas/medical.schema.js";
import { summarizeWithOllama } from "../services/ollama.service.js";

export const privacyRouter = Router();

privacyRouter.post("/summarize", async (req, res, next) => {
  try {
    const parsed = PrivacySummarizeRequestSchema.parse(req.body);
    const result = await summarizeWithOllama(parsed);

    res.json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});
