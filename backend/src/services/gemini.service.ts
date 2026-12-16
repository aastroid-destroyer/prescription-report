import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { z } from "zod";
import { env } from "../config/env.js";
import {
  LAB_REPORT_SYSTEM_INSTRUCTION,
  LAB_REPORT_USER_PROMPT,
} from "../prompts/labReport.prompt.js";
import {
  BLISTER_OCR_SYSTEM_INSTRUCTION,
  BLISTER_OCR_USER_PROMPT,
} from "../prompts/blisterPack.prompt.js";
import {
  PRESCRIPTION_SYSTEM_INSTRUCTION,
  PRESCRIPTION_USER_PROMPT,
} from "../prompts/prescription.prompt.js";
import {
  RawLabReportExtractionSchema,
  RawPrescriptionExtractionSchema,
  type LabReportResult,
  type PrescriptionResult,
} from "../schemas/medical.schema.js";
import {
  AiFallbackAssessmentSchema,
  BlisterOcrExtractionSchema,
  type AiFallbackAssessment,
  type BlisterOcrExtraction,
} from "../schemas/medisafe.schema.js";
import { HEMATOSCAN_SYSTEM_INSTRUCTION } from "../prompts/hematoscan.prompt.js";
import {
  HEMATO_AI_JSON_SCHEMA,
  HematoAiAssessmentSchema,
  type HematoAiAssessment,
} from "../schemas/hematoscan.schema.js";
import { AppError } from "../utils/errors.js";
import {
  applyLabReportGuardrails,
  applyPrescriptionGuardrails,
} from "./guardrails.service.js";

const FALLBACK_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
];

const MODEL_ATTEMPT_TIMEOUT_MS = 22000;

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

function getCandidateModels(): string[] {
  const candidates = [env.GEMINI_MODEL, ...FALLBACK_MODELS];
  return Array.from(new Set(candidates.filter(Boolean)));
}

function extractErrorMeta(err: unknown): {
  status?: number;
  name: string;
  message: string;
} {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: unknown }).status)
      : undefined;
  const name = err instanceof Error ? err.name : "Error";
  const message = err instanceof Error ? err.message : String(err);
  return { status, name, message };
}

function isRetryableModelError(err: unknown): boolean {
  const { status, name, message } = extractErrorMeta(err);
  if (name === "AbortError" || name === "TimeoutError") return true;
  if (status === 404 || status === 503 || status === 504 || status === 400) {
    return true;
  }
  return /404|503|high demand|not found|no longer available|aborted|timeout/i.test(
    message
  );
}

export interface InlineImage {
  buffer: Buffer;
  mimeType: string;
}

async function callModelOnce(params: {
  ai: GoogleGenAI;
  model: string;
  images: InlineImage[];
  systemInstruction: string;
  userPrompt: string;
  useMinimalThinking: boolean;
  responseJsonSchema?: unknown;
}) {
  return params.ai.models.generateContent({
    model: params.model,
    contents: [
      {
        role: "user",
        parts: [
          ...params.images.map((img) => ({
            inlineData: {
              mimeType: img.mimeType,
              data: img.buffer.toString("base64"),
            },
          })),
          { text: params.userPrompt },
        ],
      },
    ],
    config: {
      systemInstruction: params.systemInstruction,
      responseMimeType: "application/json",
      ...(params.responseJsonSchema
        ? { responseJsonSchema: params.responseJsonSchema }
        : {}),
      temperature: 0.1,
      ...(params.useMinimalThinking
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
        : {}),
      abortSignal: AbortSignal.timeout(MODEL_ATTEMPT_TIMEOUT_MS),
    },
  });
}

async function extractStructuredFromImage<T>(params: {
  buffer: Buffer;
  mimeType: string;
  systemInstruction: string;
  userPrompt: string;
  zodSchema: z.ZodType<T, z.ZodTypeDef, unknown>;
}): Promise<{ data: T; modelUsed: string }> {
  return extractStructuredFromImages({
    images: [{ buffer: params.buffer, mimeType: params.mimeType }],
    systemInstruction: params.systemInstruction,
    userPrompt: params.userPrompt,
    zodSchema: params.zodSchema,
  });
}

async function extractStructuredFromImages<T>(params: {
  images: InlineImage[];
  systemInstruction: string;
  userPrompt: string;
  zodSchema: z.ZodType<T, z.ZodTypeDef, unknown>;
  responseJsonSchema?: unknown;
}): Promise<{ data: T; modelUsed: string }> {
  const ai = getGeminiClient();
  const models = getCandidateModels();
  let lastErr: unknown;

  for (let i = 0; i < models.length; i += 1) {
    const modelName = models[i];
    try {
      let response;
      try {
        response = await callModelOnce({
          ai,
          model: modelName,
          images: params.images,
          systemInstruction: params.systemInstruction,
          userPrompt: params.userPrompt,
          useMinimalThinking: true,
          responseJsonSchema: params.responseJsonSchema,
        });
      } catch (firstErr) {
        const meta = extractErrorMeta(firstErr);
        if (meta.status === 400 && /thinking/i.test(meta.message)) {
          response = await callModelOnce({
            ai,
            model: modelName,
            images: params.images,
            systemInstruction: params.systemInstruction,
            userPrompt: params.userPrompt,
            useMinimalThinking: false,
            responseJsonSchema: params.responseJsonSchema,
          });
        } else {
          throw firstErr;
        }
      }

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

      return {
        data: params.zodSchema.parse(parsedJson),
        modelUsed: modelName,
      };
    } catch (err) {
      if (err instanceof AppError) throw err;

      lastErr = err;
      const meta = extractErrorMeta(err);
      const hasNext = i < models.length - 1;
      if (isRetryableModelError(err) && hasNext) {
        console.warn(
          `[Gemini Service] Model "${modelName}" failed (${meta.status || meta.name}). Falling back to "${models[i + 1]}".`
        );
        continue;
      }
      break;
    }
  }

  const { status, name, message } = extractErrorMeta(lastErr);
  console.error("[Gemini Service Error]", name, status || "", message);

  if (
    name === "AbortError" ||
    name === "TimeoutError" ||
    /aborted|timeout/i.test(message)
  ) {
    throw new AppError(
      504,
      "GEMINI_TIMEOUT",
      "AI request timed out. Please try again.",
      "সার্ভার থেকে উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
    );
  }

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

export async function decodePrescriptionImage(
  buffer: Buffer,
  mimeType: string
): Promise<PrescriptionResult> {
  const { data, modelUsed } = await extractStructuredFromImage({
    buffer,
    mimeType,
    systemInstruction: PRESCRIPTION_SYSTEM_INSTRUCTION,
    userPrompt: PRESCRIPTION_USER_PROMPT,
    zodSchema: RawPrescriptionExtractionSchema,
  });

  return applyPrescriptionGuardrails(data, modelUsed);
}

export async function decodeLabReportImage(
  buffer: Buffer,
  mimeType: string
): Promise<LabReportResult> {
  const { data, modelUsed } = await extractStructuredFromImage({
    buffer,
    mimeType,
    systemInstruction: LAB_REPORT_SYSTEM_INSTRUCTION,
    userPrompt: LAB_REPORT_USER_PROMPT,
    zodSchema: RawLabReportExtractionSchema,
  });

  return applyLabReportGuardrails(data, modelUsed);
}

export async function extractBlisterPackFromImage(
  buffer: Buffer,
  mimeType: string
): Promise<{ data: BlisterOcrExtraction; modelUsed: string }> {
  return extractStructuredFromImage({
    buffer,
    mimeType,
    systemInstruction: BLISTER_OCR_SYSTEM_INSTRUCTION,
    userPrompt: BLISTER_OCR_USER_PROMPT,
    zodSchema: BlisterOcrExtractionSchema,
  });
}

export async function runHematoScanVisionAnalysis(params: {
  images: InlineImage[];
  userPrompt: string;
}): Promise<{ data: HematoAiAssessment; modelUsed: string }> {
  return extractStructuredFromImages({
    images: params.images,
    systemInstruction: HEMATOSCAN_SYSTEM_INSTRUCTION,
    userPrompt: params.userPrompt,
    zodSchema: HematoAiAssessmentSchema,
    responseJsonSchema: HEMATO_AI_JSON_SCHEMA,
  });
}

async function callTextModelOnce(params: {
  ai: GoogleGenAI;
  model: string;
  prompt: string;
  useMinimalThinking: boolean;
}) {
  return params.ai.models.generateContent({
    model: params.model,
    contents: [
      {
        role: "user",
        parts: [{ text: params.prompt }],
      },
    ],
    config: {
      responseMimeType: "application/json",
      temperature: 0.1,
      ...(params.useMinimalThinking
        ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } }
        : {}),
      abortSignal: AbortSignal.timeout(MODEL_ATTEMPT_TIMEOUT_MS),
    },
  });
}

export async function runGeminiDrugFallbackCheck(
  prompt: string
): Promise<{ data: AiFallbackAssessment; modelUsed: string }> {
  const ai = getGeminiClient();
  const models = getCandidateModels();
  let lastErr: unknown;

  for (let i = 0; i < models.length; i += 1) {
    const modelName = models[i];
    try {
      let response;
      try {
        response = await callTextModelOnce({
          ai,
          model: modelName,
          prompt,
          useMinimalThinking: true,
        });
      } catch (firstErr) {
        const meta = extractErrorMeta(firstErr);
        if (meta.status === 400 && /thinking/i.test(meta.message)) {
          response = await callTextModelOnce({
            ai,
            model: modelName,
            prompt,
            useMinimalThinking: false,
          });
        } else {
          throw firstErr;
        }
      }

      const rawText = response.text;
      if (!rawText) {
        throw new Error("Gemini returned an empty fallback response.");
      }

      const parsedJson = JSON.parse(stripMarkdownJsonFence(rawText)) as unknown;
      return {
        data: AiFallbackAssessmentSchema.parse(parsedJson),
        modelUsed: modelName,
      };
    } catch (err) {
      lastErr = err;
      const hasNext = i < models.length - 1;
      if (isRetryableModelError(err) && hasNext) {
        continue;
      }
      break;
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error("Gemini fallback check failed.");
}
