import crypto from "node:crypto";
import { buildAiFallbackPrompt } from "../prompts/blisterPack.prompt.js";
import {
  AI_ASSISTED_BADGE_BN,
  MEDISAFE_DISCLAIMER_BN,
  MEDISAFE_DISCLAIMER_EN,
  type BlisterOcrExtraction,
  type EvaluatedActiveMed,
  type MediSafeCheckResult,
  type SafetyFinding,
} from "../schemas/medisafe.schema.js";
import { AppError } from "../utils/errors.js";
import {
  buildMediSafeVoiceSummaryBn,
  computeRiskLevel,
  evaluateDeterministicSafety,
  getRiskLabelBn,
  normalizeConditions,
} from "./drugSafetyEngine.service.js";
import { resolveMedicine } from "./formulary.service.js";
import {
  extractBlisterPackFromImage,
  isGeminiConfigured,
  runGeminiDrugFallbackCheck,
} from "./gemini.service.js";

export interface MediSafePipelineInput {
  image?: {
    buffer: Buffer;
    mimeType: string;
  };
  brandQuery?: string;
  activeMeds: string[];
  conditions: string[];
}

function buildUnverifiedAdvisoryFinding(reasonBn: string): SafetyFinding {
  return {
    id: "AI_UNVERIFIED_CATALOG",
    severity: "MODERATE",
    category: "UNVERIFIED_BRAND",
    titleBn: "ওষুধটি লোকাল ৫০-ব্র্যান্ড ডাটাবেসে পাওয়া যায়নি",
    explanationBn: reasonBn,
    actionBn:
      "নিরাপদ থাকতে ওষুধের পাতার জেনেরিক নাম দেখে নিবন্ধিত চিকিৎসক বা ফার্মাসিস্টের সাথে যাচাই করে নিন।",
    sourceTag: "AI_ASSISTED_CHECK",
    sourceBadgeBn: AI_ASSISTED_BADGE_BN,
  };
}

export async function checkMedicineSafety(
  input: MediSafePipelineInput
): Promise<MediSafeCheckResult> {
  const trimmedQuery = input.brandQuery?.trim() || "";
  if (!input.image && !trimmedQuery) {
    throw new AppError(
      400,
      "MISSING_INPUT",
      "Provide either a medicine blister-pack image or a brandQuery string.",
      "ওষুধের পাতার ছবি আপলোড করুন অথবা ব্র্যান্ডের নাম লিখুন।"
    );
  }

  const checkId = `medisafe-${crypto.randomUUID()}`;
  const checkedAt = new Date().toISOString();
  const inputMode: "image" | "query" = input.image ? "image" : "query";

  let ocrMeta: (BlisterOcrExtraction & { modelUsed: string }) | undefined;
  let targetQuery = trimmedQuery;
  let extractedGeneric = "";
  let strength = "";

  // Stage 2: Multimodal OCR Extraction (if image provided)
  if (input.image) {
    const ocrResult = await extractBlisterPackFromImage(
      input.image.buffer,
      input.image.mimeType
    );
    ocrMeta = {
      ...ocrResult.data,
      modelUsed: ocrResult.modelUsed,
    };

    const unreadable =
      ocrResult.data.isBlurry ||
      ocrResult.data.confidence < 0.45 ||
      (!ocrResult.data.brandName.trim() &&
        !ocrResult.data.extractedGeneric.trim());

    if (unreadable) {
      const retakeMsg =
        ocrResult.data.retakeGuidanceBn.trim() ||
        "ওষুধের পাতার লেখা পরিষ্কার বোঝা যাচ্ছে না। ভালো আলোতে ওষুধের নাম স্পষ্ট রেখে আবার ছবি তুলুন।";

      const evaluatedMeds: EvaluatedActiveMed[] = input.activeMeds.map(
        (rawName) => {
          const resolved = resolveMedicine(rawName);
          return resolved
            ? {
                rawName,
                matched: true,
                brandName: resolved.brandName,
                genericName: resolved.genericName,
                drugClass: resolved.drugClass,
              }
            : { rawName, matched: false };
        }
      );

      return {
        id: checkId,
        checkedAt,
        inputMode,
        needsRetake: true,
        retakeMessageBn: retakeMsg,
        ocr: ocrMeta,
        scannedMedicine: {
          displayName: ocrResult.data.brandName || "অস্পষ্ট ছবি",
          brandName: ocrResult.data.brandName || "",
          strength: ocrResult.data.strength || "",
          genericName: ocrResult.data.extractedGeneric || "",
          drugClass: "",
          commonUseBn: "",
        },
        matchedInFormulary: false,
        riskLevel: "YELLOW",
        riskLabelBn: "ছবি পরিষ্কার নয় — পুনরায় তুলুন",
        stewardship: {
          isAntibiotic: false,
          isSteroid: false,
          isNSAID: false,
          badgesBn: [],
        },
        findings: [],
        activeMedsEvaluated: evaluatedMeds,
        conditionsEvaluated: normalizeConditions(input.conditions),
        aiFallbackUsed: false,
        aiProviderUsed: "none",
        voiceSummaryBn: retakeMsg,
        disclaimerBn: MEDISAFE_DISCLAIMER_BN,
        disclaimerEn: MEDISAFE_DISCLAIMER_EN,
      };
    }

    targetQuery = ocrResult.data.brandName.trim() || ocrResult.data.extractedGeneric.trim();
    extractedGeneric = ocrResult.data.extractedGeneric.trim();
    strength = ocrResult.data.strength.trim();
  }

  // Stage 3: Local Formulary Normalization
  const scannedResolved = resolveMedicine(targetQuery, extractedGeneric);
  const resolvedActiveMeds = input.activeMeds.map((rawName) => ({
    rawName,
    resolved: resolveMedicine(rawName),
  }));

  const activeMedsEvaluated: EvaluatedActiveMed[] = resolvedActiveMeds.map(
    ({ rawName, resolved }) =>
      resolved
        ? {
            rawName,
            matched: true,
            brandName: resolved.brandName,
            genericName: resolved.genericName,
            drugClass: resolved.drugClass,
          }
        : { rawName, matched: false }
  );

  // Stage 4: Deterministic Safety Engine (Zero Hallucination)
  const deterministic = evaluateDeterministicSafety({
    scanned: scannedResolved,
    rawQueryName: targetQuery,
    activeMeds: resolvedActiveMeds,
    conditions: input.conditions,
  });

  const findings: SafetyFinding[] = [...deterministic.findings];
  let aiFallbackUsed = false;
  let aiProviderUsed: "none" | "gemini" = "none";

  const stewardship = { ...deterministic.stewardship };
  let displayGeneric = scannedResolved?.genericName || extractedGeneric;
  let displayClass = scannedResolved?.drugClass || "";
  let commonUseBn =
    scannedResolved?.commonUseBn ||
    "স্থানীয় ক্যাটালগে এই ব্র্যান্ডটির বিস্তারিত পাওয়া যায়নি।";

  const hasUnknownActiveMed = resolvedActiveMeds.some((m) => !m.resolved);
  const needsFallback =
    !scannedResolved || (hasUnknownActiveMed && resolvedActiveMeds.length > 0);

  // Stage 5: Bounded AI Fallback (Only when outside curated local catalog)
  if (needsFallback) {
    const prompt = buildAiFallbackPrompt({
      scannedName: scannedResolved?.brandName || targetQuery,
      strength,
      extractedGeneric: displayGeneric,
      activeMeds: activeMedsEvaluated,
      conditions: deterministic.conditionsEvaluated,
    });

    if (isGeminiConfigured()) {
      try {
        const geminiOut = await runGeminiDrugFallbackCheck(prompt);
        aiFallbackUsed = true;
        aiProviderUsed = "gemini";

        if (!scannedResolved) {
          displayGeneric = geminiOut.data.genericGuess || displayGeneric;
          displayClass = geminiOut.data.drugClassGuess || displayClass;
          commonUseBn = geminiOut.data.commonUseBn || commonUseBn;
          if (geminiOut.data.isAntibiotic) {
            stewardship.isAntibiotic = true;
            if (!stewardship.badgesBn.includes("অ্যান্টিবায়োটিক")) {
              stewardship.badgesBn.push("অ্যান্টিবায়োটিক");
            }
          }
          if (geminiOut.data.isSteroid) {
            stewardship.isSteroid = true;
            if (!stewardship.badgesBn.includes("স্টেরয়েড")) {
              stewardship.badgesBn.push("স্টেরয়েড");
            }
          }
          if (geminiOut.data.isNSAID) {
            stewardship.isNSAID = true;
            if (!stewardship.badgesBn.includes("NSAID ব্যথানাশক")) {
              stewardship.badgesBn.push("NSAID ব্যথানাশক");
            }
          }
        }

        geminiOut.data.findings.forEach((item, idx) => {
          findings.push({
            id: `AI_GEMINI_${idx + 1}`,
            severity: item.severity,
            category: item.category,
            titleBn: item.titleBn,
            explanationBn: item.explanationBn,
            actionBn: item.actionBn,
            sourceTag: "AI_ASSISTED_CHECK",
            sourceBadgeBn: AI_ASSISTED_BADGE_BN,
          });
        });
      } catch {
        if (!scannedResolved) {
          findings.push(
            buildUnverifiedAdvisoryFinding(
              "এই ওষুধটি লোকাল ক্যাটালগে নেই এবং ক্লাউড AI ফ্যালব্যাক থেকে তথ্য পাওয়া যায়নি।"
            )
          );
        }
      }
    } else if (!scannedResolved) {
      findings.push(
        buildUnverifiedAdvisoryFinding(
          "এই ওষুধটি ৫০টি যাচাইকৃত লোকাল ব্র্যান্ডের তালিকায় নেই এবং Gemini API কনফিগার করা নেই।"
        )
      );
    }
  }

  // Keep deterministic VERIFIED_LOCAL_RULE findings first, sorted HIGH -> MODERATE
  findings.sort((a, b) => {
    if (a.sourceTag !== b.sourceTag) {
      return a.sourceTag === "VERIFIED_LOCAL_RULE" ? -1 : 1;
    }
    if (a.severity !== b.severity) {
      return a.severity === "HIGH" ? -1 : 1;
    }
    return 0;
  });

  const finalRiskLevel = computeRiskLevel(findings);
  const finalRiskLabelBn = getRiskLabelBn(finalRiskLevel);
  const displayName = scannedResolved?.brandName || targetQuery;

  const voiceSummaryBn = aiFallbackUsed
    ? buildMediSafeVoiceSummaryBn({
        displayName,
        genericName: displayGeneric,
        riskLevel: finalRiskLevel,
        stewardshipBadgesBn: stewardship.badgesBn,
        findings,
      })
    : deterministic.voiceSummaryBn;

  return {
    id: checkId,
    checkedAt,
    inputMode,
    needsRetake: false,
    ...(ocrMeta ? { ocr: ocrMeta } : {}),
    scannedMedicine: {
      displayName,
      brandName: scannedResolved?.brandName || targetQuery,
      strength,
      genericName: displayGeneric,
      drugClass: displayClass,
      commonUseBn,
    },
    matchedInFormulary: Boolean(scannedResolved),
    riskLevel: finalRiskLevel,
    riskLabelBn: finalRiskLabelBn,
    stewardship,
    findings,
    activeMedsEvaluated,
    conditionsEvaluated: deterministic.conditionsEvaluated,
    aiFallbackUsed,
    aiProviderUsed,
    voiceSummaryBn,
    disclaimerBn: MEDISAFE_DISCLAIMER_BN,
    disclaimerEn: MEDISAFE_DISCLAIMER_EN,
  };
}
