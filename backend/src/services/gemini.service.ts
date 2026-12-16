import { GoogleGenAI, type Schema } from "@google/genai";
import type { z } from "zod";
import { env } from "../config/env.js";
import {
  LAB_REPORT_SYSTEM_INSTRUCTION,
  LAB_REPORT_USER_PROMPT,
} from "../prompts/labReport.prompt.js";
import {
  PRESCRIPTION_SYSTEM_INSTRUCTION,
  PRESCRIPTION_USER_PROMPT,
} from "../prompts/prescription.prompt.js";
import {
  RawLabReportExtractionSchema,
  RawPrescriptionExtractionSchema,
  labReportGeminiSchema,
  prescriptionGeminiSchema,
  type LabReportResult,
  type PrescriptionResult,
} from "../schemas/medical.schema.js";
import { AppError } from "../utils/errors.js";
import {
  applyLabReportGuardrails,
  applyPrescriptionGuardrails,
} from "./guardrails.service.js";

export function isGeminiConfigured(): boolean {
  return Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.length > 0);
}

function getGeminiClient(): GoogleGenAI {
  if (!isGeminiConfigured()) {
    throw new AppError(
      503,
      "GEMINI_NOT_CONFIGURED",
      "GEMINI_API_KEY is not configured in backend/.env.",
      "সার্ভারে Gemini API কী কনফিগার করা নেই।"
    );
  }
  return new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
}

function stripMarkdownJsonFence(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

async function extractStructuredFromImage<T>(params: {
  buffer: Buffer;
  mimeType: string;
  systemInstruction: string;
  userPrompt: string;
  responseSchema: Schema;
  zodSchema: z.ZodType<T, z.ZodTypeDef, unknown>;
}): Promise<T> {
  const ai = getGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: env.GEMINI_MODEL,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: params.mimeType,
                data: params.buffer.toString("base64"),
              },
            },
            { text: params.userPrompt },
          ],
        },
      ],
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: "application/json",
        responseSchema: params.responseSchema,
        temperature: 0.1,
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new AppError(
        502,
        "GEMINI_EMPTY_RESPONSE",
        "Gemini returned an empty response.",
        "ছবিটি থেকে তথ্য পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।"
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(stripMarkdownJsonFence(rawText));
    } catch {
      throw new AppError(
        502,
        "GEMINI_INVALID_JSON",
        "Gemini returned malformed JSON.",
        "তথ্য প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে পরিষ্কার ছবি দিয়ে আবার চেষ্টা করুন।"
      );
    }

    return params.zodSchema.parse(parsedJson);
  } catch (err) {
    if (err instanceof AppError) throw err;

    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status?: unknown }).status)
        : undefined;
    const message = err instanceof Error ? err.message : String(err);

    if (status === 429 || /429|quota|rate limit/i.test(message)) {
      throw new AppError(
        429,
        "GEMINI_RATE_LIMITED",
        "Gemini API rate limit or quota exceeded. Please try again shortly.",
        "AI সার্ভিসের সীমা সাময়িকভাবে পূর্ণ হয়েছে। একটু পর আবার চেষ্টা করুন।"
      );
    }

    throw new AppError(
      502,
      "GEMINI_UPSTREAM_ERROR",
      `Failed to process document via Gemini: ${message}`,
      "ডকুমেন্ট বিশ্লেষণ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
    );
  }
}

export async function decodePrescriptionImage(
  buffer: Buffer,
  mimeType: string
): Promise<PrescriptionResult> {
  const raw = await extractStructuredFromImage({
    buffer,
    mimeType,
    systemInstruction: PRESCRIPTION_SYSTEM_INSTRUCTION,
    userPrompt: PRESCRIPTION_USER_PROMPT,
    responseSchema: prescriptionGeminiSchema,
    zodSchema: RawPrescriptionExtractionSchema,
  });

  return applyPrescriptionGuardrails(raw, "gemini-2.5-flash");
}

export async function decodeLabReportImage(
  buffer: Buffer,
  mimeType: string
): Promise<LabReportResult> {
  const raw = await extractStructuredFromImage({
    buffer,
    mimeType,
    systemInstruction: LAB_REPORT_SYSTEM_INSTRUCTION,
    userPrompt: LAB_REPORT_USER_PROMPT,
    responseSchema: labReportGeminiSchema,
    zodSchema: RawLabReportExtractionSchema,
  });

  return applyLabReportGuardrails(raw, "gemini-2.5-flash");
}
