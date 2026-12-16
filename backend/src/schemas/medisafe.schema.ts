import { z } from "zod";

export const MEDISAFE_DISCLAIMER_EN =
  "MediSafe BD is a preliminary medication safety and health-awareness tool. It does not prescribe medicine, alter doctor-approved regimens, or replace a licensed physician or pharmacist.";

export const MEDISAFE_DISCLAIMER_BN =
  "সতর্কতা: এটি শুধুমাত্র প্রাথমিক স্বাস্থ্য-সচেতনতা ও ওষুধের সম্ভাব্য ঝুঁকি শনাক্তকরণের সহায়ক টুল; কোনোভাবেই নিবন্ধিত চিকিৎসকের বিকল্প নয়।";

export const VERIFIED_LOCAL_BADGE_BN = "✓ যাচাইকৃত লোকাল রুল";
export const AI_ASSISTED_BADGE_BN = "AI সহায়ক যাচাই";

export const SUPPORTED_CONDITIONS = [
  { id: "dengue", labelEn: "Dengue Fever", labelBn: "ডেঙ্গু জ্বর" },
  { id: "kidney_disease", labelEn: "Kidney Disease", labelBn: "কিডনি সমস্যা" },
  { id: "pregnancy", labelEn: "Pregnancy", labelBn: "গর্ভাবস্থা" },
  { id: "gastric_ulcer", labelEn: "Gastric Ulcer", labelBn: "গ্যাস্ট্রিক আলসার" },
  { id: "liver_disease", labelEn: "Liver Disease", labelBn: "লিভার সমস্যা" },
] as const;

export type SupportedConditionId = (typeof SUPPORTED_CONDITIONS)[number]["id"];

export interface DemoPreset {
  id: string;
  titleBn: string;
  subtitleBn: string;
  activeMeds: string[];
  conditions: SupportedConditionId[];
  quickTests: Array<{
    brand: string;
    labelBn: string;
    expectedRisk: "RED" | "YELLOW" | "GREEN";
  }>;
}

export const DEMO_PRESETS: DemoPreset[] = [
  {
    id: "heart_patient",
    titleBn: "হৃদরোগী প্রোফাইল (Heart Patient)",
    subtitleBn: "চলমান ওষুধ: Ecosprin 75mg, Napa 500mg",
    activeMeds: ["Ecosprin 75mg", "Napa 500mg"],
    conditions: [],
    quickTests: [
      {
        brand: "Clofenac",
        labelBn: "Clofenac যাচাই (Bleeding Risk)",
        expectedRisk: "RED",
      },
      {
        brand: "Ace",
        labelBn: "Ace যাচাই (Duplicate Paracetamol)",
        expectedRisk: "RED",
      },
    ],
  },
  {
    id: "antibiotic_timing",
    titleBn: "অ্যান্টিবায়োটিক ও গ্যাস্ট্রিক (Timing)",
    subtitleBn: "চলমান ওষুধ: Antacid Plus",
    activeMeds: ["Antacid Plus"],
    conditions: [],
    quickTests: [
      {
        brand: "Ciprocin",
        labelBn: "Ciprocin যাচাই (২ ঘণ্টা গ্যাপ + অ্যান্টিবায়োটিক)",
        expectedRisk: "YELLOW",
      },
      {
        brand: "Zimax",
        labelBn: "Zimax যাচাই (অ্যান্টিবায়োটিক সতর্কতা)",
        expectedRisk: "YELLOW",
      },
    ],
  },
  {
    id: "dengue_fever",
    titleBn: "ডেঙ্গু জ্বর (Dengue Guardrail)",
    subtitleBn: "অবস্থা: ডেঙ্গু জ্বর সক্রিয়",
    activeMeds: [],
    conditions: ["dengue"],
    quickTests: [
      {
        brand: "Voltalin",
        labelBn: "Voltalin যাচাই (Dengue NSAID নিষেধাজ্ঞা)",
        expectedRisk: "RED",
      },
      {
        brand: "Napa",
        labelBn: "Napa যাচাই (Paracetamol তুলনা)",
        expectedRisk: "GREEN",
      },
    ],
  },
];

export const FormularyMedicineSchema = z.object({
  brandName: z.string().min(1),
  aliases: z.array(z.string()).default([]),
  genericName: z.string().min(1),
  drugClass: z.string().min(1),
  isAntibiotic: z.boolean(),
  isSteroid: z.boolean(),
  isNSAID: z.boolean(),
  commonUseBn: z.string().min(1),
});

export type FormularyMedicine = z.infer<typeof FormularyMedicineSchema>;

export const InteractionRuleSchema = z.object({
  id: z.string().min(1),
  severity: z.enum(["HIGH", "MODERATE"]),
  type: z.string().min(1),
  triggerA: z.string().min(1),
  triggerB: z.string().min(1),
  titleBn: z.string().min(1),
  explanationBn: z.string().min(1),
  actionBn: z.string().min(1),
});

export type InteractionRule = z.infer<typeof InteractionRuleSchema>;

export const BlisterOcrExtractionSchema = z.object({
  brandName: z.string().default(""),
  strength: z.string().default(""),
  extractedGeneric: z.string().default(""),
  confidence: z.number().min(0).max(1).default(0),
  isBlurry: z.boolean().default(false),
  retakeGuidanceBn: z.string().default(""),
});

export type BlisterOcrExtraction = z.infer<typeof BlisterOcrExtractionSchema>;

export const AiFallbackFindingSchema = z.object({
  severity: z.enum(["HIGH", "MODERATE"]),
  category: z.string().default("AI_SAFETY_NOTE"),
  titleBn: z.string().min(1),
  explanationBn: z.string().min(1),
  actionBn: z.string().min(1),
});

export const AiFallbackAssessmentSchema = z.object({
  genericGuess: z.string().default(""),
  drugClassGuess: z.string().default(""),
  isAntibiotic: z.boolean().default(false),
  isSteroid: z.boolean().default(false),
  isNSAID: z.boolean().default(false),
  commonUseBn: z.string().default(""),
  findings: z.array(AiFallbackFindingSchema).default([]),
});

export type AiFallbackAssessment = z.infer<typeof AiFallbackAssessmentSchema>;

export const SafetyFindingSchema = z.object({
  id: z.string(),
  severity: z.enum(["HIGH", "MODERATE"]),
  category: z.string(),
  titleBn: z.string(),
  explanationBn: z.string(),
  actionBn: z.string(),
  relatedDrug: z.string().optional(),
  relatedCondition: z.string().optional(),
  sourceTag: z.enum(["VERIFIED_LOCAL_RULE", "AI_ASSISTED_CHECK"]),
  sourceBadgeBn: z.string(),
});

export type SafetyFinding = z.infer<typeof SafetyFindingSchema>;

export const MediSafeCheckRequestSchema = z.object({
  brandQuery: z.string().trim().max(150).optional(),
  activeMeds: z.array(z.string().trim().min(1).max(120)).max(25).default([]),
  conditions: z.array(z.string().trim().min(1).max(60)).max(15).default([]),
});

export type MediSafeCheckRequest = z.infer<typeof MediSafeCheckRequestSchema>;

export type RiskLevel = "RED" | "YELLOW" | "GREEN";

export interface EvaluatedActiveMed {
  rawName: string;
  matched: boolean;
  brandName?: string;
  genericName?: string;
  drugClass?: string;
}

export interface EvaluatedCondition {
  id: string;
  labelBn: string;
}

export interface ScannedMedicineSummary {
  displayName: string;
  brandName: string;
  strength: string;
  genericName: string;
  drugClass: string;
  commonUseBn: string;
}

export interface MediSafeCheckResult {
  id: string;
  checkedAt: string;
  inputMode: "image" | "query";
  needsRetake: boolean;
  retakeMessageBn?: string;
  ocr?: BlisterOcrExtraction & { modelUsed: string };
  scannedMedicine: ScannedMedicineSummary;
  matchedInFormulary: boolean;
  riskLevel: RiskLevel;
  riskLabelBn: string;
  stewardship: {
    isAntibiotic: boolean;
    isSteroid: boolean;
    isNSAID: boolean;
    badgesBn: string[];
  };
  findings: SafetyFinding[];
  activeMedsEvaluated: EvaluatedActiveMed[];
  conditionsEvaluated: EvaluatedCondition[];
  aiFallbackUsed: boolean;
  aiProviderUsed: "none" | "gemini";
  voiceSummaryBn: string;
  disclaimerBn: string;
  disclaimerEn: string;
}
