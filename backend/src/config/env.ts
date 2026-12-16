import "dotenv/config";

export interface AppEnv {
  PORT: number;
  CORS_ORIGIN: string;
  GEMINI_API_KEY: string;
  GEMINI_MODEL: string;
  DATABASE_URL: string;
  SQLITE_PATH: string;
}

function parsePort(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const defaultSqlitePath = process.env.VERCEL
  ? "/tmp/rxbangla.db"
  : "./data/rxbangla.db";

export const env: AppEnv = {
  PORT: parsePort(process.env.PORT, 5000),
  CORS_ORIGIN: process.env.CORS_ORIGIN?.trim() || "http://localhost:3000",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() || "",
  GEMINI_MODEL: process.env.GEMINI_MODEL?.trim() || "gemini-3-flash-preview",
  DATABASE_URL:
    process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || "",
  SQLITE_PATH: process.env.SQLITE_PATH?.trim() || defaultSqlitePath,
};
