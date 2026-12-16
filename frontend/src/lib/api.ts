import type {
  ApiErrorPayload,
  DecodedDocumentResult,
  HealthResponse,
  HistoryListItem,
  LabReportResult,
  PrescriptionResult,
} from "@/types/medical";
import type {
  HematoScanResult,
  HematoSymptoms,
  ProcessedCapture,
} from "@/types/hematoscan";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL !== undefined
    ? process.env.NEXT_PUBLIC_API_URL
    : process.env.NODE_ENV === "development"
      ? "http://localhost:5000"
      : ""
).replace(/\/+$/, "");

async function parseApiResponse<T>(res: Response): Promise<T> {
  const json = (await res.json().catch(() => null)) as
    | { success: true; data: T }
    | ApiErrorPayload
    | null;

  if (!res.ok || !json || !json.success) {
    const errPayload = json && !json.success ? json.error : null;
    const message =
      errPayload?.messageBn ||
      errPayload?.message ||
      `সার্ভার থেকে ত্রুটি পাওয়া গেছে (HTTP ${res.status})`;
    throw new Error(message);
  }

  return json.data;
}

export async function fetchHealth(): Promise<HealthResponse | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/health`, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return null;
    return await parseApiResponse<HealthResponse>(res);
  } catch {
    return null;
  }
}

const DECODE_TIMEOUT_MS = 65000;

async function postDecodeDocument<T>(
  endpoint: string,
  file: File,
  save: boolean,
  externalSignal?: AbortSignal
): Promise<T> {
  const formData = new FormData();
  formData.append("image", file);

  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, DECODE_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener("abort", onExternalAbort, { once: true });

  try {
    const res = await fetch(
      `${API_BASE_URL}${endpoint}?save=${save ? "true" : "false"}`,
      {
        method: "POST",
        body: formData,
        signal: controller.signal,
      }
    );

    return await parseApiResponse<T>(res);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      if (timedOut) {
        throw new Error(
          "সার্ভার থেকে উত্তর আসতে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
        );
      }
      const cancelErr = new Error("বিশ্লেষণ বাতিল করা হয়েছে।");
      cancelErr.name = "UserCancelledError";
      throw cancelErr;
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export async function decodePrescription(
  file: File,
  save = true,
  signal?: AbortSignal
): Promise<PrescriptionResult> {
  return postDecodeDocument<PrescriptionResult>(
    "/api/decode/prescription",
    file,
    save,
    signal
  );
}

export async function decodeLabReport(
  file: File,
  save = true,
  signal?: AbortSignal
): Promise<LabReportResult> {
  return postDecodeDocument<LabReportResult>(
    "/api/decode/lab-report",
    file,
    save,
    signal
  );
}

export async function fetchBackendHistory(): Promise<HistoryListItem[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/history`, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return [];
    return await parseApiResponse<HistoryListItem[]>(res);
  } catch {
    return [];
  }
}

export async function saveBackendHistory(
  record: DecodedDocumentResult
): Promise<HistoryListItem | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/history`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(record),
    });
    if (!res.ok) return null;
    return await parseApiResponse<HistoryListItem>(res);
  } catch {
    return null;
  }
}

export async function deleteBackendHistory(id: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE_URL}/api/history/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchBanglaAudioBlob(text: string): Promise<Blob> {
  const res = await fetch(`${API_BASE_URL}/api/tts/speak`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    throw new Error(`বাংলা অডিও সার্ভারে ত্রুটি (HTTP ${res.status})`);
  }

  return res.blob();
}

const HEMATOSCAN_TIMEOUT_MS = 50000;

export async function screenHematology(params: {
  captures: ProcessedCapture[];
  symptoms: HematoSymptoms;
  signal?: AbortSignal;
}): Promise<HematoScanResult> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, HEMATOSCAN_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  params.signal?.addEventListener("abort", onExternalAbort, { once: true });

  try {
    const formData = new FormData();
    formData.append(
      "payload",
      JSON.stringify({
        captures: params.captures.map((c) => c.input),
        symptoms: params.symptoms,
      })
    );

    params.captures.forEach((cap, idx) => {
      formData.append(`raw_${idx}`, cap.rawRoiBlob, `raw_${idx}.jpg`);
      formData.append(
        `calibrated_${idx}`,
        cap.calibratedRoiBlob,
        `calibrated_${idx}.jpg`
      );
    });

    const res = await fetch(`${API_BASE_URL}/api/screen-hematology`, {
      method: "POST",
      body: formData,
      signal: controller.signal,
    });

    return await parseApiResponse<HematoScanResult>(res);
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      if (timedOut) {
        throw new Error(
          "স্ক্রিনিং বিশ্লেষণে বেশি সময় লাগছে। অনুগ্রহ করে আবার চেষ্টা করুন।"
        );
      }
      const cancelErr = new Error("স্ক্রিনিং বাতিল করা হয়েছে।");
      cancelErr.name = "UserCancelledError";
      throw cancelErr;
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
    params.signal?.removeEventListener("abort", onExternalAbort);
  }
}
