import { GoogleGenAI } from "@google/genai";
import { env } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { isGeminiConfigured } from "./gemini.service.js";

export interface TtsSynthesisResult {
  buffer: Buffer;
  mimeType: string;
  provider: string;
}

const MAX_TTS_CHUNK_CHARS = 180;

function splitTextForTts(text: string): string[] {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const sentences = normalized
    .split(/(?<=[।.!?,;\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let buffer = "";

  const pushWordWise = (longStr: string) => {
    const words = longStr.split(" ");
    let current = "";
    for (const word of words) {
      if (current && current.length + word.length + 1 > MAX_TTS_CHUNK_CHARS) {
        chunks.push(current);
        current = word;
      } else {
        current = current ? `${current} ${word}` : word;
      }
    }
    if (current) chunks.push(current);
  };

  for (const sentence of sentences) {
    if (sentence.length > MAX_TTS_CHUNK_CHARS) {
      if (buffer) {
        chunks.push(buffer);
        buffer = "";
      }
      pushWordWise(sentence);
      continue;
    }

    if (buffer && buffer.length + sentence.length + 1 > MAX_TTS_CHUNK_CHARS) {
      chunks.push(buffer);
      buffer = sentence;
    } else {
      buffer = buffer ? `${buffer} ${sentence}` : sentence;
    }
  }

  if (buffer) chunks.push(buffer);
  return chunks;
}

function stripId3v2Header(mp3Buffer: Buffer): Buffer {
  if (
    mp3Buffer.length >= 10 &&
    mp3Buffer[0] === 0x49 &&
    mp3Buffer[1] === 0x44 &&
    mp3Buffer[2] === 0x33
  ) {
    const size =
      ((mp3Buffer[6] & 0x7f) << 21) |
      ((mp3Buffer[7] & 0x7f) << 14) |
      ((mp3Buffer[8] & 0x7f) << 7) |
      (mp3Buffer[9] & 0x7f);
    const totalTagBytes = 10 + size;
    if (totalTagBytes < mp3Buffer.length) {
      return mp3Buffer.subarray(totalTagBytes);
    }
  }
  return mp3Buffer;
}

async function synthesizeWithGoogleTranslateTts(
  text: string
): Promise<Buffer> {
  const chunks = splitTextForTts(text);
  if (chunks.length === 0) {
    throw new Error("Empty text for TTS.");
  }

  const audioParts: Buffer[] = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=bn&q=${encodeURIComponent(chunks[i])}`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      throw new Error(`Google TTS HTTP ${res.status}`);
    }

    const rawBuf = Buffer.from(await res.arrayBuffer());
    if (rawBuf.length === 0) {
      throw new Error("Google TTS returned an empty audio buffer.");
    }

    audioParts.push(i === 0 ? rawBuf : stripId3v2Header(rawBuf));
  }

  return Buffer.concat(audioParts);
}

function wrapPcmAsWav(
  pcmData: Buffer,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16
): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmData.length, 40);

  return Buffer.concat([header, pcmData]);
}

async function synthesizeWithGeminiTts(text: string): Promise<Buffer> {
  const ai = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ role: "user", parts: [{ text }] }],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: "Aoede" },
        },
      },
    },
  });

  const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inlineData?.data) {
    throw new Error("Gemini TTS returned no audio data.");
  }

  const pcmBuf = Buffer.from(inlineData.data, "base64");
  const rateMatch = inlineData.mimeType?.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number.parseInt(rateMatch[1], 10) : 24000;
  return wrapPcmAsWav(pcmBuf, sampleRate);
}

export async function synthesizeBanglaSpeech(
  text: string
): Promise<TtsSynthesisResult> {
  try {
    const mp3 = await synthesizeWithGoogleTranslateTts(text);
    return {
      buffer: mp3,
      mimeType: "audio/mpeg",
      provider: "google-bangla-mp3",
    };
  } catch (primaryErr) {
    console.warn(
      "[TTS Primary Fallback]",
      primaryErr instanceof Error ? primaryErr.message : String(primaryErr)
    );
  }

  if (isGeminiConfigured()) {
    try {
      const wav = await synthesizeWithGeminiTts(text);
      return {
        buffer: wav,
        mimeType: "audio/wav",
        provider: "gemini-tts",
      };
    } catch (fallbackErr) {
      console.error(
        "[TTS Gemini Fallback Error]",
        fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)
      );
    }
  }

  throw new AppError(
    502,
    "TTS_FAILED",
    "Failed to synthesize Bangla audio.",
    "বাংলা অডিও তৈরি করতে সমস্যা হয়েছে।"
  );
}
