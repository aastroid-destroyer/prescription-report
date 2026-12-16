import "dotenv/config";

export interface AppEnv {
  PORT: number;
  CORS_ORIGIN: string;
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
  OLLAMA_URL: string;
  OLLAMA_MODEL: string;
  SQLITE_PATH: string;
}

function parsePort(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export const env: AppEnv = {
  PORT: parsePort(process.env.PORT, 5000),
  CORS_ORIGIN: process.env.CORS_ORIGIN?.trim() || "http://localhost:3000",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() || "",
  GEMINI_MODEL: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash",
  OLLAMA_URL: (process.env.OLLAMA_URL?.trim() || "http://localhost:11434").replace(/\/+$/, ""),
  OLLAMA_MODEL: process.env.OLLAMA_MODEL?.trim() || "gemma3:4b",
  SQLITE_PATH: process.env.SQLITE_PATH?.trim() || "./data/rxbangla.db",
};
