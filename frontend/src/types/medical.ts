export type ConfidenceLevel = "high" | "medium" | "low";

export type MealTiming =
  | "before_meal"
  | "after_meal"
  | "with_meal"
  | "anytime"
  | "unknown";

export type LabTestStatus =
  | "normal"
  | "high"
  | "low"
  | "critical"
  | "unknown";

export interface ScheduleCounts {
  morning: number;
  noon: number;
  night: number;
}

export interface MedicineItem {
  name: string;
  genericName: string;
  strength: string;
  rawDosage: string;
  schedule: ScheduleCounts;
  mealTiming: MealTiming;
  mealTimingBn: string;
  durationText: string;
  durationBn: string;
  purposeSimpleBn: string;
  confidence: ConfidenceLevel;
  confidenceScore: number;
  needsVerification: boolean;
  warningBn?: string;
}

export interface ScheduledDose {
  medicineName: string;
  strength: string;
  doseCount: number;
  mealTiming: MealTiming;
  mealTimingBn: string;
  needsVerification: boolean;
}

export interface DailySchedule {
  morning: ScheduledDose[];
  noon: ScheduledDose[];
  night: ScheduledDose[];
}

export interface PrescriptionResult {
  id: string;
  createdAt: string;
  documentType: "prescription";
  hasLowConfidenceItems: boolean;
  medicines: MedicineItem[];
  dailySchedule: DailySchedule;
  generalAdviceBn: string[];
  voiceSummaryBn: string;
  disclaimerBn: string;
  disclaimerEn: string;
  processedBy: string;
}

export interface LabTestItem {
  testName: string;
  testNameBn: string;
  patientValueRaw: string;
  patientValueNum: number | null;
  unit: string;
  referenceRangeText: string;
  refMin: number | null;
  refMax: number | null;
  status: LabTestStatus;
  statusBn: string;
  plainBanglaExplanation: string;
  confidence: ConfidenceLevel;
  confidenceScore: number;
  needsVerification: boolean;
  warningBn?: string;
}

export interface LabReportResult {
  id: string;
  createdAt: string;
  documentType: "lab_report";
  reportCategory: string;
  abnormalCount: number;
  hasLowConfidenceItems: boolean;
  tests: LabTestItem[];
  overallSummaryBn: string;
  voiceSummaryBn: string;
  disclaimerBn: string;
  disclaimerEn: string;
  processedBy: string;
}

export type DecodedDocumentResult = PrescriptionResult | LabReportResult;

export interface HealthResponse {
  status: string;
  service: string;
  timestamp: string;
  gemini: {
    configured: boolean;
    model: string;
  };
  hematoscan?: {
    thresholdsVersion: string;
  };
  storage: {
    driver?: "neon-postgres" | "sqlite";
    sqlitePath: string;
    ready: boolean;
  };
}

export interface HistoryListItem {
  id: string;
  documentType: "prescription" | "lab_report";
  title: string;
  createdAt: string;
  hasLowConfidenceItems: boolean;
  summaryText: string;
  record: DecodedDocumentResult;
}

export interface ApiErrorPayload {
  success: false;
  error: {
    code: string;
    message: string;
    messageBn?: string;
    details?: Array<{ path: string; message: string }>;
  };
}
