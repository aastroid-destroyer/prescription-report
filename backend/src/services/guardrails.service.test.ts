import assert from "node:assert/strict";
import test from "node:test";
import {
  CLINICAL_DISCLAIMER_BN,
  CLINICAL_DISCLAIMER_EN,
  LOW_CONFIDENCE_WARNING_BN,
} from "../schemas/medical.schema.js";
import {
  applyLabReportGuardrails,
  applyPrescriptionGuardrails,
  evaluateLabStatus,
  parseDosageShorthand,
  parseReferenceRange,
} from "./guardrails.service.js";

test("parseDosageShorthand handles Bangla digits, English fractions, and medical shorthand", () => {
  const bangla = parseDosageShorthand("১+০+১ খাওয়ার পরে");
  assert.deepEqual(bangla.schedule, { morning: 1, noon: 0, night: 1 });
  assert.equal(bangla.mealTimingHint, "after_meal");

  const bd = parseDosageShorthand("BD AC");
  assert.deepEqual(bd.schedule, { morning: 1, noon: 0, night: 1 });
  assert.equal(bd.mealTimingHint, "before_meal");

  const tds = parseDosageShorthand("TDS PC");
  assert.deepEqual(tds.schedule, { morning: 1, noon: 1, night: 1 });
  assert.equal(tds.mealTimingHint, "after_meal");

  const hs = parseDosageShorthand("HS");
  assert.deepEqual(hs.schedule, { morning: 0, noon: 0, night: 1 });

  const half = parseDosageShorthand("1/2 + 0 + 1/2");
  assert.deepEqual(half.schedule, { morning: 0.5, noon: 0, night: 0.5 });
});

test("applyPrescriptionGuardrails builds dailySchedule, flags illegible items, and attaches disclaimers", () => {
  const result = applyPrescriptionGuardrails({
    medicines: [
      {
        name: "Tab. Napa Extend",
        genericName: "Paracetamol",
        strength: "665mg",
        rawDosage: "1+0+1 PC",
        schedule: { morning: 0, noon: 0, night: 0 },
        mealTiming: "unknown",
        durationText: "5 days",
        durationBn: "৫ দিন",
        purposeSimpleBn: "জ্বর ও ব্যথা কমানোর জন্য",
        confidence: "high",
        confidenceScore: 0.94,
      },
      {
        name: "[অস্পষ্ট]",
        genericName: "",
        strength: "",
        rawDosage: "HS",
        schedule: { morning: 0, noon: 0, night: 1 },
        mealTiming: "after_meal",
        durationText: "7 days",
        durationBn: "৭ দিন",
        purposeSimpleBn: "",
        confidence: "medium",
        confidenceScore: 0.85,
      },
    ],
    generalAdviceBn: ["প্রচুর পানি খাবেন"],
    voiceSummaryBn: "",
  });

  assert.equal(result.documentType, "prescription");
  assert.equal(result.hasLowConfidenceItems, true);
  assert.equal(result.medicines[0].needsVerification, false);
  assert.equal(result.medicines[0].mealTiming, "after_meal");
  assert.equal(result.medicines[0].mealTimingBn, "খাওয়ার পরে");
  assert.deepEqual(result.medicines[0].schedule, { morning: 1, noon: 0, night: 1 });

  assert.equal(result.medicines[1].needsVerification, true);
  assert.equal(result.medicines[1].confidence, "low");
  assert.equal(result.medicines[1].warningBn, LOW_CONFIDENCE_WARNING_BN);

  assert.equal(result.dailySchedule.morning.length, 1);
  assert.equal(result.dailySchedule.noon.length, 0);
  assert.equal(result.dailySchedule.night.length, 2);

  assert.ok(result.voiceSummaryBn.length > 0);
  assert.equal(result.disclaimerBn, CLINICAL_DISCLAIMER_BN);
  assert.equal(result.disclaimerEn, CLINICAL_DISCLAIMER_EN);
});

test("parseReferenceRange and evaluateLabStatus handle bounded and one-sided ranges deterministically", () => {
  assert.deepEqual(parseReferenceRange("3.9 - 6.1"), { refMin: 3.9, refMax: 6.1 });
  assert.deepEqual(parseReferenceRange("< 200"), { refMin: null, refMax: 200 });
  assert.deepEqual(parseReferenceRange(">= 40"), { refMin: 40, refMax: null });

  assert.equal(evaluateLabStatus(5.2, 3.9, 6.1), "normal");
  assert.equal(evaluateLabStatus(7.4, 3.9, 6.1), "high");
  assert.equal(evaluateLabStatus(11.0, 3.9, 6.1), "critical");
  assert.equal(evaluateLabStatus(3.1, 3.9, 6.1), "low");
  assert.equal(evaluateLabStatus(2.0, 3.9, 6.1), "critical");
  assert.equal(evaluateLabStatus(220, null, 200), "high");
});

test("applyLabReportGuardrails overrides incorrect LLM status using numeric bounds", () => {
  const result = applyLabReportGuardrails({
    reportCategory: "Blood Glucose & Lipid Profile",
    tests: [
      {
        testName: "Fasting Blood Glucose",
        testNameBn: "খালি পেটে রক্তের সুগার",
        patientValueRaw: "8.4",
        patientValueNum: 8.4,
        unit: "mmol/L",
        referenceRangeText: "3.9 - 6.1",
        refMin: null,
        refMax: null,
        status: "normal",
        plainBanglaExplanation: "খালি পেটে রক্তে গ্লুকোজের মাত্রা পরিমাপ করে।",
        confidence: "high",
        confidenceScore: 0.95,
      },
      {
        testName: "Total Cholesterol",
        testNameBn: "মোট কোলেস্টেরল",
        patientValueRaw: "180",
        patientValueNum: 180,
        unit: "mg/dL",
        referenceRangeText: "< 200",
        refMin: null,
        refMax: 200,
        status: "normal",
        plainBanglaExplanation: "রক্তে চর্বির মাত্রা নির্দেশ করে।",
        confidence: "low",
        confidenceScore: 0.4,
      },
    ],
    overallSummaryBn: "",
    voiceSummaryBn: "",
  });

  assert.equal(result.tests[0].status, "high");
  assert.equal(result.tests[0].statusBn, "উচ্চ (বেশি)");
  assert.equal(result.tests[1].status, "normal");
  assert.equal(result.tests[1].needsVerification, true);
  assert.equal(result.tests[1].warningBn, LOW_CONFIDENCE_WARNING_BN);
  assert.equal(result.abnormalCount, 1);
  assert.equal(result.hasLowConfidenceItems, true);
  assert.equal(result.disclaimerBn, CLINICAL_DISCLAIMER_BN);
});
