import {
  SUPPORTED_CONDITIONS,
  VERIFIED_LOCAL_BADGE_BN,
  type EvaluatedCondition,
  type FormularyMedicine,
  type RiskLevel,
  type SafetyFinding,
} from "../schemas/medisafe.schema.js";
import { getInteractionRules } from "./formulary.service.js";

export interface DeterministicEngineInput {
  scanned: FormularyMedicine | null;
  rawQueryName: string;
  activeMeds: Array<{
    rawName: string;
    resolved: FormularyMedicine | null;
  }>;
  conditions: string[];
}

export interface DeterministicEngineOutput {
  findings: SafetyFinding[];
  riskLevel: RiskLevel;
  riskLabelBn: string;
  stewardship: {
    isAntibiotic: boolean;
    isSteroid: boolean;
    isNSAID: boolean;
    badgesBn: string[];
  };
  conditionsEvaluated: EvaluatedCondition[];
  voiceSummaryBn: string;
}

const CONDITION_LOOKUP = new Map<string, EvaluatedCondition>(
  SUPPORTED_CONDITIONS.flatMap((c) => [
    [c.id.toLowerCase(), { id: c.id, labelBn: c.labelBn }],
    [c.labelEn.toLowerCase(), { id: c.id, labelBn: c.labelBn }],
    [c.labelBn.toLowerCase(), { id: c.id, labelBn: c.labelBn }],
  ])
);

export function normalizeConditions(rawConditions: string[]): EvaluatedCondition[] {
  const seen = new Set<string>();
  const result: EvaluatedCondition[] = [];

  for (const raw of rawConditions) {
    const key = raw.trim().toLowerCase();
    if (!key) continue;
    const matched = CONDITION_LOOKUP.get(key);
    if (matched) {
      if (!seen.has(matched.id)) {
        seen.add(matched.id);
        result.push(matched);
      }
    } else if (!seen.has(key)) {
      seen.add(key);
      result.push({ id: key, labelBn: raw.trim() });
    }
  }

  return result;
}

export function getRiskLabelBn(riskLevel: RiskLevel): string {
  switch (riskLevel) {
    case "RED":
      return "উচ্চ ঝুঁকি — সাবধান!";
    case "YELLOW":
      return "সতর্কতা প্রয়োজন";
    case "GREEN":
      return "তুলনামূলক নিরাপদ";
  }
}

export function computeRiskLevel(findings: SafetyFinding[]): RiskLevel {
  if (findings.some((f) => f.severity === "HIGH")) return "RED";
  if (findings.some((f) => f.severity === "MODERATE")) return "YELLOW";
  return "GREEN";
}

function matchesTrigger(
  trigger: string,
  target: { med?: FormularyMedicine; conditionId?: string }
): boolean {
  const tokens = trigger
    .split("|")
    .map((t) => t.trim())
    .filter(Boolean);

  for (const token of tokens) {
    const colonIdx = token.indexOf(":");
    if (colonIdx === -1) continue;
    const kind = token.slice(0, colonIdx).toLowerCase();
    const value = token.slice(colonIdx + 1).trim().toLowerCase();

    if (kind === "condition") {
      if (target.conditionId && target.conditionId.toLowerCase() === value) {
        return true;
      }
    } else if (kind === "class" && target.med) {
      if (target.med.drugClass.toLowerCase() === value) {
        return true;
      }
      if (value === "nsaid" && target.med.isNSAID) return true;
      if (value === "steroid" && target.med.isSteroid) return true;
    } else if (kind === "generic" && target.med) {
      if (target.med.genericName.toLowerCase() === value) {
        return true;
      }
    }
  }

  return false;
}

export function buildMediSafeVoiceSummaryBn(params: {
  displayName: string;
  genericName: string;
  riskLevel: RiskLevel;
  stewardshipBadgesBn: string[];
  findings: SafetyFinding[];
}): string {
  const parts: string[] = [];
  const medIntro = params.genericName
    ? `${params.displayName} (${params.genericName})`
    : params.displayName;

  if (params.riskLevel === "RED") {
    parts.push(`${medIntro} নিয়ে উচ্চ ঝুঁকি শনাক্ত হয়েছে।`);
  } else if (params.riskLevel === "YELLOW") {
    parts.push(`${medIntro} ব্যবহারের ক্ষেত্রে সতর্কতা প্রয়োজন।`);
  } else {
    parts.push(
      `${medIntro} আপনার দেওয়া চলমান ওষুধ ও অবস্থার সাথে প্রাথমিক পরীক্ষায় তুলনামূলক নিরাপদ দেখাচ্ছে।`
    );
  }

  if (params.stewardshipBadgesBn.length > 0) {
    parts.push(`এটি একটি ${params.stewardshipBadgesBn.join(" ও ")}।`);
  }

  const topFindings = params.findings.slice(0, 2);
  for (const finding of topFindings) {
    parts.push(`${finding.titleBn}। ${finding.actionBn}`);
  }

  parts.push(
    "মনে রাখবেন, এটি প্রাথমিক সচেতনতামূলক তথ্য; যেকোনো ওষুধ গ্রহণের আগে নিবন্ধিত চিকিৎসকের পরামর্শ নিন।"
  );

  return parts.join(" ");
}

export function evaluateDeterministicSafety(
  input: DeterministicEngineInput
): DeterministicEngineOutput {
  const conditionsEvaluated = normalizeConditions(input.conditions);
  const findings: SafetyFinding[] = [];
  const seenKeys = new Set<string>();
  const duplicateMedIndices = new Set<number>();

  const pushFinding = (finding: SafetyFinding) => {
    const dedupeKey = `${finding.id}::${finding.relatedDrug || ""}::${finding.relatedCondition || ""}`;
    if (seenKeys.has(dedupeKey)) return;
    seenKeys.add(dedupeKey);
    findings.push(finding);
  };

  const scanned = input.scanned;
  const stewardshipBadgesBn: string[] = [];

  if (scanned) {
    if (scanned.isAntibiotic) stewardshipBadgesBn.push("অ্যান্টিবায়োটিক");
    if (scanned.isSteroid) stewardshipBadgesBn.push("স্টেরয়েড");
    if (scanned.isNSAID) stewardshipBadgesBn.push("NSAID ব্যথানাশক");

    // 1. Duplicate Generic Check (HIGH)
    const scannedGenericLower = scanned.genericName.trim().toLowerCase();
    input.activeMeds.forEach((activeMed, idx) => {
      if (!activeMed.resolved) return;
      if (activeMed.resolved.genericName.trim().toLowerCase() === scannedGenericLower) {
        duplicateMedIndices.add(idx);
        pushFinding({
          id: "DUPLICATE_GENERIC",
          severity: "HIGH",
          category: "DUPLICATE_GENERIC",
          titleBn: `একই উপাদানের ডাবল ওষুধ: ${scanned.brandName} ও ${activeMed.resolved.brandName} (${scanned.genericName})`,
          explanationBn: `আপনি ইতিমধ্যে ${activeMed.rawName} খাচ্ছেন, যাতে ${scanned.genericName} রয়েছে। ${scanned.brandName}-তেও হুবহু একই উপাদান (${scanned.genericName}) আছে। একসাথে দুটি ব্র্যান্ড খেলে ওভারডোজ হয়ে লিভার বা কিডনির মারাত্মক ক্ষতি হতে পারে।`,
          actionBn: `একই উপাদানের দুটি ব্র্যান্ড একসাথে খাবেন না। যেকোনো একটি বন্ধ রাখতে বা সঠিক মাত্রা জানতে চিকিৎসকের সাথে পরামর্শ করুন।`,
          relatedDrug: activeMed.resolved.brandName,
          sourceTag: "VERIFIED_LOCAL_RULE",
          sourceBadgeBn: VERIFIED_LOCAL_BADGE_BN,
        });
      }
    });

    // 2. Antibiotic & Steroid Stewardship (MODERATE)
    if (scanned.isAntibiotic) {
      pushFinding({
        id: "STEWARDSHIP_ANTIBIOTIC",
        severity: "MODERATE",
        category: "ANTIBIOTIC_STEWARDSHIP",
        titleBn: `সতর্কতা: ${scanned.brandName} একটি অ্যান্টিবায়োটিক (${scanned.genericName})`,
        explanationBn:
          "সাধারণ ভাইরাস জ্বর, সর্দি-কাশি বা হালকা ব্যথায় অ্যান্টিবায়োটিক কাজ করে না। চিকিৎসকের পরামর্শ ছাড়া অ্যান্টিবায়োটিক খেলে বা কোর্স মাঝপথে বন্ধ করলে শরীরে অ্যান্টিবায়োটিক রেজিস্ট্যান্স তৈরি হয়।",
        actionBn:
          "নিবন্ধিত চিকিৎসকের প্রেসক্রিপশন ছাড়া অ্যান্টিবায়োটিক খাবেন না এবং শুরু করলে ডাক্তারের নির্ধারিত পূর্ণ কোর্স শেষ করুন।",
        sourceTag: "VERIFIED_LOCAL_RULE",
        sourceBadgeBn: VERIFIED_LOCAL_BADGE_BN,
      });
    }

    if (scanned.isSteroid) {
      pushFinding({
        id: "STEWARDSHIP_STEROID",
        severity: "MODERATE",
        category: "STEROID_STEWARDSHIP",
        titleBn: `সতর্কতা: ${scanned.brandName} একটি স্টেরয়েড ওষুধ (${scanned.genericName})`,
        explanationBn:
          "স্টেরয়েড জাতীয় ওষুধ ডাক্তারের তত্ত্বাবধান ছাড়া সেবন করলে রোগ প্রতিরোধ ক্ষমতা কমে যাওয়া, ডায়াবেটিস বা রক্তচাপ বেড়ে যাওয়া এবং পাকস্থলীর ক্ষতির ঝুঁকি থাকে।",
        actionBn:
          "চিকিৎসকের পরামর্শ ছাড়া এই স্টেরয়েড শুরু করবেন না বা দীর্ঘদিন খেলে হঠাৎ নিজে থেকে বন্ধ করবেন না।",
        sourceTag: "VERIFIED_LOCAL_RULE",
        sourceBadgeBn: VERIFIED_LOCAL_BADGE_BN,
      });
    }

    // 3. 15 Deterministic Interaction & Condition Rules
    const rules = getInteractionRules();
    for (const rule of rules) {
      const aIsCondition = rule.triggerA.toLowerCase().startsWith("condition:");
      const bIsCondition = rule.triggerB.toLowerCase().startsWith("condition:");

      if (aIsCondition || bIsCondition) {
        const condTrigger = aIsCondition ? rule.triggerA : rule.triggerB;
        const drugTrigger = aIsCondition ? rule.triggerB : rule.triggerA;

        if (!matchesTrigger(drugTrigger, { med: scanned })) continue;

        for (const cond of conditionsEvaluated) {
          if (matchesTrigger(condTrigger, { conditionId: cond.id })) {
            pushFinding({
              id: rule.id,
              severity: rule.severity,
              category: rule.type,
              titleBn: rule.titleBn,
              explanationBn: rule.explanationBn,
              actionBn: rule.actionBn,
              relatedCondition: cond.labelBn,
              sourceTag: "VERIFIED_LOCAL_RULE",
              sourceBadgeBn: VERIFIED_LOCAL_BADGE_BN,
            });
          }
        }
      } else {
        input.activeMeds.forEach((activeMed, idx) => {
          if (!activeMed.resolved) return;

          // Avoid double-firing same-class overlap when exact duplicate generic already flagged
          if (
            duplicateMedIndices.has(idx) &&
            rule.type === "SAME_CLASS_OVERLAP"
          ) {
            return;
          }

          const forwardMatch =
            matchesTrigger(rule.triggerA, { med: scanned }) &&
            matchesTrigger(rule.triggerB, { med: activeMed.resolved });
          const reverseMatch =
            matchesTrigger(rule.triggerB, { med: scanned }) &&
            matchesTrigger(rule.triggerA, { med: activeMed.resolved });

          if (forwardMatch || reverseMatch) {
            pushFinding({
              id: rule.id,
              severity: rule.severity,
              category: rule.type,
              titleBn: rule.titleBn,
              explanationBn: rule.explanationBn,
              actionBn: rule.actionBn,
              relatedDrug: activeMed.resolved.brandName,
              sourceTag: "VERIFIED_LOCAL_RULE",
              sourceBadgeBn: VERIFIED_LOCAL_BADGE_BN,
            });
          }
        });
      }
    }
  }

  // Sort HIGH before MODERATE
  findings.sort((a, b) => {
    if (a.severity === b.severity) return 0;
    return a.severity === "HIGH" ? -1 : 1;
  });

  const riskLevel = computeRiskLevel(findings);
  const displayName = scanned ? scanned.brandName : input.rawQueryName;
  const genericName = scanned ? scanned.genericName : "";

  return {
    findings,
    riskLevel,
    riskLabelBn: getRiskLabelBn(riskLevel),
    stewardship: {
      isAntibiotic: Boolean(scanned?.isAntibiotic),
      isSteroid: Boolean(scanned?.isSteroid),
      isNSAID: Boolean(scanned?.isNSAID),
      badgesBn: stewardshipBadgesBn,
    },
    conditionsEvaluated,
    voiceSummaryBn: buildMediSafeVoiceSummaryBn({
      displayName,
      genericName,
      riskLevel,
      stewardshipBadgesBn,
      findings,
    }),
  };
}
