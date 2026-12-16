import type { ReferenceMode } from "@/lib/hematoscan/whiteBalance";
import type { ScreeningSite } from "@/lib/hematoscan/roiStats";

export type RiskLevel = "RED" | "YELLOW" | "GREEN";
export type { ReferenceMode, ScreeningSite };

/** Normalised (0–1) box relative to the full image frame. */
export interface NormalizedBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CaptureInput {
  site: ScreeningSite;
  referenceMode: ReferenceMode;
  whiteRef: {
    meanRgb: [number, number, number];
    luminance: number;
    stdDev: number;
    clippedRatio: number;
  };
  roiLab: {
    L: number;
    a: number;
    b: number;
    medianA: number;
    medianB: number;
    validPixelRatio: number;
  };
  quality: {
    blurScore: number;
    glareRatio: number;
    roiPixelCount: number;
  };
}

export type PregnancyStatus = "yes" | "no" | "not_applicable";
export type AgeGroup = "under5" | "5_17" | "18_49" | "50_plus";

export interface HematoSymptoms {
  pregnant: PregnancyStatus;
  fatigueDizziness: boolean;
  darkUrine: boolean;
  ageGroup: AgeGroup;
}

export type SignLevel = "normal" | "moderate" | "severe";

export interface SiteAssessment {
  site: ScreeningSite;
  siteLabelBn: string;
  condition: "anemia" | "jaundice";
  metric: "a" | "b";
  metricLabelBn: string;
  value: number;
  gauge: {
    direction: "lower_is_worse" | "higher_is_worse";
    greenLimit: number;
    redLimit: number;
    min: number;
    max: number;
  };
  colorimetrySign: SignLevel;
  finalSign: SignLevel;
  aiEscalated: boolean;
  referenceMode: ReferenceMode;
  lowConfidence: boolean;
  aiObservation?: {
    pallor: "none" | "mild" | "marked";
    icterus: "none" | "mild" | "marked";
  };
}

export interface GuidanceCard {
  id: string;
  titleBn: string;
  itemsBn: string[];
  tipBn: string;
  tone: "diet" | "care" | "warning";
}

export interface HematoScanResult {
  id: string;
  screenedAt: string;
  needsRetake: boolean;
  retakeReasonsBn: string[];
  retakeMessageBn?: string;
  sites: SiteAssessment[];
  anemiaTier: RiskLevel | null;
  jaundiceTier: RiskLevel | null;
  overallTier: RiskLevel;
  riskLabelBn: string;
  reasonsBn: string[];
  lowConfidence: boolean;
  aiProviderUsed: "none" | "gemini";
  aiModelUsed?: string;
  aiEscalated: boolean;
  aiNarrativeBn?: string;
  aiStatusNoteBn?: string;
  guidance: {
    cards: GuidanceCard[];
    referral: {
      levelBn: string;
      actionBn: string;
      testsBn: string[];
      helplines: Array<{ labelBn: string; number: string }>;
    };
  };
  voiceSummaryBn: string;
  thresholdsVersion: string;
  symptoms: HematoSymptoms;
  disclaimerBn: string;
  disclaimerEn: string;
}

/** Client-side processed capture: metrics + preview images. */
export interface ProcessedCapture {
  input: CaptureInput;
  rawRoiBlob: Blob;
  calibratedRoiBlob: Blob;
  rawRoiUrl: string;
  calibratedRoiUrl: string;
  whiteSwatchCss: string;
  localWarningsBn: string[];
}
