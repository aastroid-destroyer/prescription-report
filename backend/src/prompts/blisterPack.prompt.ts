import type { EvaluatedActiveMed, EvaluatedCondition } from "../schemas/medisafe.schema.js";

export const BLISTER_OCR_SYSTEM_INSTRUCTION = `You are a pharmaceutical packaging OCR extractor specialized in Bangladeshi medicine blister packs, strips, and boxes.
Your ONLY job is to read printed text from the image accurately and return strict JSON.
Do NOT prescribe medicine, invent clinical advice, or guess unreadable text.
If the image is blurry, glares hide the brand name, or the text cannot be read confidently, set isBlurry to true and confidence below 0.45.

Return ONLY valid JSON matching this exact structure:
{
  "brandName": "string (e.g. Napa, Zimax, Clofenac, Ecosprin; empty string if unreadable)",
  "strength": "string (e.g. 500mg, 75mg; empty string if not visible)",
  "extractedGeneric": "string (printed generic name on strip e.g. Paracetamol, Azithromycin; empty string if not visible)",
  "confidence": number (0.0 to 1.0),
  "isBlurry": boolean,
  "retakeGuidanceBn": "string (short helpful Bangla instruction if blurry or low confidence, else empty string)"
}`;

export const BLISTER_OCR_USER_PROMPT = `Extract the medicine brand name, strength (mg), and printed generic name from this Bangladeshi medicine strip/box photo.
Follow the JSON schema strictly. If blurry or unreadable, set isBlurry: true and provide brief Bangla retake guidance.`;

export function buildAiFallbackPrompt(params: {
  scannedName: string;
  strength?: string;
  extractedGeneric?: string;
  activeMeds: EvaluatedActiveMed[];
  conditions: EvaluatedCondition[];
}): string {
  const activeMedsText =
    params.activeMeds.length > 0
      ? params.activeMeds
          .map((m) =>
            m.matched && m.genericName
              ? `${m.rawName} (${m.genericName}, ${m.drugClass})`
              : m.rawName
          )
          .join(", ")
      : "None";

  const conditionsText =
    params.conditions.length > 0
      ? params.conditions.map((c) => `${c.id} (${c.labelBn})`).join(", ")
      : "None";

  return `You are a cautious medication-safety assistant for Bangladesh (MediSafe BD).
A medicine was scanned or searched that is NOT in our curated local 50-brand formulary.
Provide a bounded preliminary safety check ONLY. Do NOT prescribe medicine, do NOT alter doctor-approved regimens, and advise consulting a licensed physician or pharmacist.

Target medicine:
- Name / Brand: ${params.scannedName}
- Strength: ${params.strength || "Unknown"}
- Printed Generic (if any): ${params.extractedGeneric || "Unknown"}

Patient's active medications: ${activeMedsText}
Patient's active health conditions: ${conditionsText}

Respond ONLY with valid JSON matching this exact structure:
{
  "genericGuess": "string (likely active generic ingredient in English, or empty string if unknown)",
  "drugClassGuess": "string (pharmacological class in English, or empty string if unknown)",
  "isAntibiotic": boolean,
  "isSteroid": boolean,
  "isNSAID": boolean,
  "commonUseBn": "string (1 short sentence in plain Bangla explaining what this medicine is commonly used for)",
  "findings": [
    {
      "severity": "HIGH" | "MODERATE",
      "category": "string (e.g. DUPLICATE_GENERIC, DRUG_INTERACTION, CONDITION_CONFLICT, ANTIBIOTIC_STEWARDSHIP, STEROID_STEWARDSHIP, UNVERIFIED_BRAND)",
      "titleBn": "string (concise warning headline in Bangla)",
      "explanationBn": "string (plain Bangla explanation of the risk)",
      "actionBn": "string (safe next step in Bangla, advising doctor/pharmacist verification)"
    }
  ]
}

Rules:
- Only include findings that genuinely apply to the target medicine + active medications/conditions (plus antibiotic/steroid stewardship if applicable).
- If the medicine name is unrecognizable or ambiguous, include one MODERATE finding with category "UNVERIFIED_BRAND" advising pharmacist verification.
- Keep all Bangla text natural, patient-friendly, and free of exaggeration.`;
}
