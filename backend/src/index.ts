import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { isGeminiConfigured } from "./services/gemini.service.js";
import { checkOllamaHealth } from "./services/ollama.service.js";

const app = createApp();

app.listen(env.PORT, async () => {
  const ollama = await checkOllamaHealth();

  console.log(`RxBangla AI Backend running at http://localhost:${env.PORT}`);
  console.log(
    `  - Gemini (${env.GEMINI_MODEL}): ${isGeminiConfigured() ? "READY" : "NOT CONFIGURED (set GEMINI_API_KEY in .env)"}`
  );
  console.log(
    `  - Ollama (${env.OLLAMA_MODEL} at ${env.OLLAMA_URL}): ${ollama.online ? (ollama.configuredModelAvailable ? "ONLINE & MODEL READY" : "ONLINE (model not pulled yet)") : "OFFLINE"}`
  );
  console.log(`  - SQLite History: ${env.SQLITE_PATH}`);
});
