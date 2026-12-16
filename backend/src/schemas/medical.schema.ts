import { Type, type Schema } from "@google/genai";
import { z } from "zod";

export const CLINICAL_DISCLAIMER_BN =
  "এটি শুধুমাত্র প্রাথমিক তথ্য ও সচেতনতার সহায়ক; ডাক্তারের বিকল্প নয়।";

export const CLINICAL_DISCLAIMER_EN =
  "RxBangla AI is an informational and health-literacy assistant designed to help patients understand existing prescriptions and lab reports. It does not diagnose diseases, prescribe medication, or replace a licensed physician or pharmacist.";

export const LOW_CONFIDENCE_WARNING_BN =
  "হাতের লেখা অস্পষ্ট — অনুগ্রহ করে ফার্মাসিস্ট বা ডাক্তারের সাথে যাচাই করুন";

export const ConfidenceLevelSchema = z.enum(["high", "medium", "low"]);
export type ConfidenceLevel = z.infer<typeof ConfidenceLevelSchema>;

export const MealTimingSchema = z.enum([
  "before_meal",
  "after_meal",
  "with_meal",
  "anytime",
  "unknown",
]);
export type MealTiming = z.infer<typeof MealTimingSchema>;

export const LabTestStatusSchema = z.enum([
  "normal",
  "high",
  "low",
  "critical",
  "unknown",
]);
export type LabTestStatus = z.infer<typeof LabTestStatusSchema>;

export const ScheduleCountsSchema = z.object({
  morning: z.number().min(0).default(0),
  noon: z.number().min(0).default(0),
  night: z.number().min(0).default(0),
});
export type ScheduleCounts = z.infer<typeof ScheduleCountsSchema>;

export const RawMedicineExtractionSchema = z.object({
  name: z.string().default(""),
  genericName: z.string().nullable().optional().default(""),
  strength: z.string().nullable().optional().default(""),
  rawDosage: z.string().default(""),
  schedule: ScheduleCountsSchema.optional().default({
    morning: 0,
    noon: 0,
    night: 0,
  }),
  mealTiming: MealTimingSchema.catch("unknown").default("unknown"),
  durationText: z.string().optional().default(""),
  durationBn: z.string().optional().default(""),
  purposeSimpleBn: z.string().optional().default(""),
  confidence: ConfidenceLevelSchema.catch("low").default("low"),
  confidenceScore: z.number().min(0).max(1).catch(0.5).default(0.5),
});
export type RawMedicineExtraction = z.infer<typeof RawMedicineExtractionSchema>;

export const RawPrescriptionExtractionSchema = z.object({
  medicines: z.array(RawMedicineExtractionSchema).default([]),
  generalAdviceBn: z.array(z.string()).default([]),
  voiceSummaryBn: z.string().optional().default(""),
});
export type RawPrescriptionExtraction = z.infer<
  typeof RawPrescriptionExtractionSchema
>;

export const MedicineItemSchema = z.object({
  name: z.string(),
  genericName: z.string(),
  strength: z.string(),
  rawDosage: z.string(),
  schedule: ScheduleCountsSchema,
  mealTiming: MealTimingSchema,
  mealTimingBn: z.string(),
  durationText: z.string(),
  durationBn: z.string(),
  purposeSimpleBn: z.string(),
  confidence: ConfidenceLevelSchema,
  confidenceScore: z.number().min(0).max(1),
  needsVerification: z.boolean(),
  warningBn: z.string().optional(),
});
export type MedicineItem = z.infer<typeof MedicineItemSchema>;

export const ScheduledDoseSchema = z.object({
  medicineName: z.string(),
  strength: z.string(),
  doseCount: z.number().positive(),
  mealTiming: MealTimingSchema,
  mealTimingBn: z.string(),
  needsVerification: z.boolean(),
});
export type ScheduledDose = z.infer<typeof ScheduledDoseSchema>;

export const DailyScheduleSchema = z.object({
  morning: z.array(ScheduledDoseSchema),
  noon: z.array(ScheduledDoseSchema),
  night: z.array(ScheduledDoseSchema),
});
export type DailySchedule = z.infer<typeof DailyScheduleSchema>;

export const PrescriptionResultSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  documentType: z.literal("prescription"),
  hasLowConfidenceItems: z.boolean(),
  medicines: z.array(MedicineItemSchema),
  dailySchedule: DailyScheduleSchema,
  generalAdviceBn: z.array(z.string()),
  voiceSummaryBn: z.string(),
  disclaimerBn: z.string(),
  disclaimerEn: z.string(),
  processedBy: z.enum(["gemini-2.5-flash", "ollama-gemma"]),
});
export type PrescriptionResult = z.infer<typeof PrescriptionResultSchema>;

export const RawLabTestExtractionSchema = z.object({
  testName: z.string().default(""),
  testNameBn: z.string().optional().default(""),
  patientValueRaw: z.string().default(""),
  patientValueNum: z.number().nullable().optional().default(null),
  unit: z.string().optional().default(""),
  referenceRangeText: z.string().optional().default(""),
  refMin: z.number().nullable().optional().default(null),
  refMax: z.number().nullable().optional().default(null),
  status: LabTestStatusSchema.catch("unknown").default("unknown"),
  plainBanglaExplanation: z.string().optional().default(""),
  confidence: ConfidenceLevelSchema.catch("low").default("low"),
  confidenceScore: z.number().min(0).max(1).catch(0.5).default(0.5),
});
export type RawLabTestExtraction = z.infer<typeof RawLabTestExtractionSchema>;

export const RawLabReportExtractionSchema = z.object({
  reportCategory: z.string().optional().default("Diagnostic Lab Report"),
  tests: z.array(RawLabTestExtractionSchema).default([]),
  overallSummaryBn: z.string().optional().default(""),
  voiceSummaryBn: z.string().optional().default(""),
});
export type RawLabReportExtraction = z.infer<
  typeof RawLabReportExtractionSchema
>;

export const LabTestItemSchema = z.object({
  testName: z.string(),
  testNameBn: z.string(),
  patientValueRaw: z.string(),
  patientValueNum: z.number().nullable(),
  unit: z.string(),
  referenceRangeText: z.string(),
  refMin: z.number().nullable(),
  refMax: z.number().nullable(),
  status: LabTestStatusSchema,
  statusBn: z.string(),
  plainBanglaExplanation: z.string(),
  confidence: ConfidenceLevelSchema,
  confidenceScore: z.number().min(0).max(1),
  needsVerification: z.boolean(),
  warningBn: z.string().optional(),
});
export type LabTestItem = z.infer<typeof LabTestItemSchema>;

export const LabReportResultSchema = z.object({
  id: z.string(),
  createdAt: z.string(),
  documentType: z.literal("lab_report"),
  reportCategory: z.string(),
  abnormalCount: z.number().int().min(0),
  hasLowConfidenceItems: z.boolean(),
  tests: z.array(LabTestItemSchema),
  overallSummaryBn: z.string(),
  voiceSummaryBn: z.string(),
  disclaimerBn: z.string(),
  disclaimerEn: z.string(),
  processedBy: z.enum(["gemini-2.5-flash", "ollama-gemma"]),
});
export type LabReportResult = z.infer<typeof LabReportResultSchema>;

export const DecodedDocumentResultSchema = z.discriminatedUnion("documentType", [
  PrescriptionResultSchema,
  LabReportResultSchema,
]);
export type DecodedDocumentResult = z.infer<typeof DecodedDocumentResultSchema>;

export const PrivacySummarizeRequestSchema = z
  .object({
    type: z.enum(["prescription", "lab_report"]),
    extractedData: z.record(z.string(), z.unknown()).optional(),
    rawText: z.string().trim().min(1).optional(),
  })
  .refine(
    (data) => Boolean(data.extractedData || data.rawText),
    "Either extractedData or rawText must be provided."
  );
export type PrivacySummarizeRequest = z.infer<
  typeof PrivacySummarizeRequestSchema
>;

export const SaveHistoryRequestSchema = DecodedDocumentResultSchema;

export const prescriptionGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    medicines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          genericName: { type: Type.STRING, nullable: true },
          strength: { type: Type.STRING, nullable: true },
          rawDosage: { type: Type.STRING },
          schedule: {
            type: Type.OBJECT,
            properties: {
              morning: { type: Type.NUMBER },
              noon: { type: Type.NUMBER },
              night: { type: Type.NUMBER },
            },
            required: ["morning", "noon", "night"],
          },
          mealTiming: {
            type: Type.STRING,
            enum: [
              "before_meal",
              "after_meal",
              "with_meal",
              "anytime",
              "unknown",
            ],
          },
          durationText: { type: Type.STRING },
          durationBn: { type: Type.STRING },
          purposeSimpleBn: { type: Type.STRING },
          confidence: {
            type: Type.STRING,
            enum: ["high", "medium", "low"],
          },
          confidenceScore: { type: Type.NUMBER },
        },
        required: [
          "name",
          "rawDosage",
          "schedule",
          "mealTiming",
          "durationText",
          "durationBn",
          "purposeSimpleBn",
          "confidence",
          "confidenceScore",
        ],
      },
    },
    generalAdviceBn: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    voiceSummaryBn: { type: Type.STRING },
  },
  required: ["medicines", "generalAdviceBn", "voiceSummaryBn"],
};

export const labReportGeminiSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    reportCategory: { type: Type.STRING },
    tests: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          testName: { type: Type.STRING },
          testNameBn: { type: Type.STRING },
          patientValueRaw: { type: Type.STRING },
          patientValueNum: { type: Type.NUMBER, nullable: true },
          unit: { type: Type.STRING },
          referenceRangeText: { type: Type.STRING },
          refMin: { type: Type.NUMBER, nullable: true },
          refMax: { type: Type.NUMBER, nullable: true },
          status: {
            type: Type.STRING,
            enum: ["normal", "high", "low", "critical", "unknown"],
          },
          plainBanglaExplanation: { type: Type.STRING },
          confidence: {
            type: Type.STRING,
            enum: ["high", "medium", "low"],
          },
          confidenceScore: { type: Type.NUMBER },
        },
        required: [
          "testName",
          "testNameBn",
          "patientValueRaw",
          "patientValueNum",
          "unit",
          "referenceRangeText",
          "refMin",
          "refMax",
          "status",
          "plainBanglaExplanation",
          "confidence",
          "confidenceScore",
        ],
      },
    },
    overallSummaryBn: { type: Type.STRING },
    voiceSummaryBn: { type: Type.STRING },
  },
  required: ["reportCategory", "tests", "overallSummaryBn", "voiceSummaryBn"],
};
