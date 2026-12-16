import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { isGeminiConfigured } from "./services/gemini.service.js";
import { getStorageInfo } from "./services/history.service.js";

const app = createApp();

if (!process.env.VERCEL) {
  const storage = getStorageInfo();
  app.listen(env.PORT, () => {
    console.log(`RxBangla AI Backend running at http://localhost:${env.PORT}`);
    console.log(
      `  - Gemini (${env.GEMINI_MODEL}): ${isGeminiConfigured() ? "READY" : "NOT CONFIGURED (set GEMINI_API_KEY in .env)"}`
    );
    console.log(`  - History Storage (${storage.driver}): ${storage.location}`);
  });
}

export default app;
