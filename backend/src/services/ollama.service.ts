import { env } from "../config/env.js";
import {
  CLINICAL_DISCLAIMER_BN,
  CLINICAL_DISCLAIMER_EN,
  type PrivacySummarizeRequest,
} from "../schemas/medical.schema.js";
import { AppError } from "../utils/errors.js";

export interface OllamaHealthStatus {
  online: boolean;
  url: string;
  configuredModel: string;
  configuredModelAvailable: boolean;
  availableModels: string[];
}

export interface PrivacySummaryResult {
  summaryBn: string;
  voiceSummaryBn: string;
  model: string;
  offlineMode: true;
  disclaimerBn: string;
  disclaimerEn: string;
}

interface OllamaTagsResponse {
  models?: Array<{ name?: string; model?: string }>;
}

interface OllamaGenerateResponse {
  response?: string;
}

export async function checkOllamaHealth(): Promise<OllamaHealthStatus> {
  try {
    const res = await fetch(`${env.OLLAMA_URL}/api/tags`, {
      method: "GET",
      signal: AbortSignal.timeout(2000),
    });

    if (!res.ok) {
      return {
        online: false,
        url: env.OLLAMA_URL,
        configuredModel: env.OLLAMA_MODEL,
        configuredModelAvailable: false,
        availableModels: [],
      };
    }

    const data = (await res.json()) as OllamaTagsResponse;
    const availableModels = (data.models ?? [])
      .map((m) => m.name || m.model || "")
      .filter(Boolean);

    const configuredModelAvailable = availableModels.some(
      (name) =>
        name === env.OLLAMA_MODEL ||
        name.startsWith(`${env.OLLAMA_MODEL}:`) ||
        env.OLLAMA_MODEL.startsWith(`${name.split(":")[0]}:`)
    );

    return {
      online: true,
      url: env.OLLAMA_URL,
      configuredModel: env.OLLAMA_MODEL,
      configuredModelAvailable,
      availableModels,
    };
  } catch {
    return {
      online: false,
      url: env.OLLAMA_URL,
      configuredModel: env.OLLAMA_MODEL,
      configuredModelAvailable: false,
      availableModels: [],
    };
  }
}

export async function summarizeWithOllama(
  input: PrivacySummarizeRequest
): Promise<PrivacySummaryResult> {
  const health = await checkOllamaHealth();
  if (!health.online) {
    throw new AppError(
      503,
      "OLLAMA_UNAVAILABLE",
      `Local Ollama server is not reachable at ${env.OLLAMA_URL}. Start it with "ollama serve" and ensure model "${env.OLLAMA_MODEL}" is pulled.`,
      "লোকাল Ollama সার্ভার চালু নেই। অফলাইন প্রাইভেসি মোড ব্যবহার করতে অনুগ্রহ করে Ollama চালু করুন।"
    );
  }

  const contentPayload = input.extractedData
    ? JSON.stringify(input.extractedData, null, 2)
    : input.rawText ?? "";

  const systemPrompt = `You are RxBangla AI's offline privacy summarizer running locally on Gemma.
RULES:
1. Summarize ONLY the provided pre-extracted medical data into very simple, compassionate Bangla for an elderly patient or caregiver.
2. NEVER diagnose diseases, NEVER suggest new medicines, and NEVER alter prescribed doses.
3. Remind the user to verify unclear items or abnormal values with a doctor or pharmacist.
4. Keep sentences short and separated by "।" so Bangla text-to-speech reads them smoothly.
5. Output plain Bangla text only (no markdown headings or bullet asterisks).`;

  const userPrompt = `Document type: ${input.type}\n\nPre-extracted data:\n${contentPayload}\n\nProvide a concise, easy-to-read Bangla summary covering the key schedule or abnormal results:`;

  try {
    const res = await fetch(`${env.OLLAMA_URL}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.OLLAMA_MODEL,
        system: systemPrompt,
        prompt: userPrompt,
        stream: false,
        options: {
          temperature: 0.2,
        },
      }),
      signal: AbortSignal.timeout(45000),
    });

    if (!res.ok) {
      const errorText = await res.text().catch(() => "");
      throw new AppError(
        503,
        "OLLAMA_UNAVAILABLE",
        `Ollama returned HTTP ${res.status} for model "${env.OLLAMA_MODEL}". Ensure the model is pulled ("ollama pull ${env.OLLAMA_MODEL}"). ${errorText}`.trim(),
        `লোকাল মডেল (${env.OLLAMA_MODEL}) পাওয়া যায়নি বা চালু হতে সমস্যা হয়েছে।`
      );
    }

    const data = (await res.json()) as OllamaGenerateResponse;
    const summaryText = (data.response ?? "").trim();

    if (!summaryText) {
      throw new AppError(
        502,
        "OLLAMA_EMPTY_RESPONSE",
        "Local Ollama model returned an empty summary.",
        "লোকাল AI থেকে কোনো সারাংশ পাওয়া যায়নি।"
      );
    }

    const voiceSummaryBn = `${summaryText} ${CLINICAL_DISCLAIMER_BN}`;

    return {
      summaryBn: summaryText,
      voiceSummaryBn,
      model: env.OLLAMA_MODEL,
      offlineMode: true,
      disclaimerBn: CLINICAL_DISCLAIMER_BN,
      disclaimerEn: CLINICAL_DISCLAIMER_EN,
    };
  } catch (err) {
    if (err instanceof AppError) throw err;

    const message = err instanceof Error ? err.message : String(err);
    throw new AppError(
      503,
      "OLLAMA_UNAVAILABLE",
      `Failed to generate offline summary with Ollama (${env.OLLAMA_MODEL}): ${message}`,
      "লোকাল Ollama মডেলের সাথে সংযোগ করা যায়নি।"
    );
  }
}
