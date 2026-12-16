import assert from "node:assert/strict";
import test from "node:test";
import type {
  CaptureInput,
  HematoAiAssessment,
  HematoSymptoms,
} from "../../schemas/hematoscan.schema.js";
import {
  classifySign,
  evaluateQualityGate,
  stratifyRisk,
  THRESHOLDS_V1,
} from "./riskStratifier.js";

function makeCapture(overrides: Partial<CaptureInput> = {}): CaptureInput {
  return {
    site: "conjunctiva",
    referenceMode: "white_paper",
    whiteRef: {
      meanRgb: [220, 218, 215],
      luminance: 218,
      stdDev: 5,
      clippedRatio: 0.01,
    },
    roiLab: {
      L: 62,
      a: 24,
      b: 12,
      medianA: 24,
      medianB: 12,
      validPixelRatio: 0.85,
    },
    quality: {
      blurScore: 80,
      glareRatio: 0.01,
      roiPixelCount: 12000,
    },
    ...overrides,
  };
}

const DEFAULT_SYMPTOMS: HematoSymptoms = {
  pregnant: "not_applicable",
  fatigueDizziness: false,
  darkUrine: false,
  ageGroup: "18_49",
};

test("classifySign handles conjunctiva, nailbed, and sclera boundaries", () => {
  const conj = THRESHOLDS_V1.sites.conjunctiva;
  assert.equal(classifySign(20, conj), "normal");
  assert.equal(classifySign(19.9, conj), "moderate");
  assert.equal(classifySign(14, conj), "moderate");
  assert.equal(classifySign(13.9, conj), "severe");

  const nail = THRESHOLDS_V1.sites.nailbed;
  assert.equal(classifySign(14, nail), "normal");
  assert.equal(classifySign(9, nail), "moderate");
  assert.equal(classifySign(8.9, nail), "severe");

  const sclera = THRESHOLDS_V1.sites.sclera;
  assert.equal(classifySign(10, sclera), "normal");
  assert.equal(classifySign(10.1, sclera), "moderate");
  assert.equal(classifySign(18, sclera), "moderate");
  assert.equal(classifySign(18.1, sclera), "severe");
});

test("evaluateQualityGate rejects blur, glare, small ROI, low valid pixels, and bad white ref", () => {
  assert.equal(evaluateQualityGate([makeCapture()]).passed, true);

  assert.equal(
    evaluateQualityGate([
      makeCapture({ quality: { blurScore: 3, glareRatio: 0, roiPixelCount: 1000 } }),
    ]).passed,
    false
  );
  assert.equal(
    evaluateQualityGate([
      makeCapture({ quality: { blurScore: 50, glareRatio: 0.15, roiPixelCount: 1000 } }),
    ]).passed,
    false
  );
  assert.equal(
    evaluateQualityGate([
      makeCapture({
        whiteRef: { meanRgb: [255, 255, 255], luminance: 255, stdDev: 0, clippedRatio: 0.5 },
      }),
    ]).passed,
    false
  );
  // auto_estimate skips white_paper reference checks
  assert.equal(
    evaluateQualityGate([
      makeCapture({
        referenceMode: "auto_estimate",
        whiteRef: { meanRgb: [255, 255, 255], luminance: 255, stdDev: 50, clippedRatio: 0.9 },
      }),
    ]).passed,
    true
  );
});

test("stratifyRisk: normal conjunctiva yields GREEN", () => {
  const res = stratifyRisk({
    captures: [makeCapture()],
    symptoms: DEFAULT_SYMPTOMS,
  });
  assert.equal(res.overallTier, "GREEN");
  assert.equal(res.anemiaTier, "GREEN");
  assert.equal(res.jaundiceTier, null);
  assert.equal(res.lowConfidence, false);
});

test("stratifyRisk: moderate anemia escalates to RED during pregnancy", () => {
  const modCapture = makeCapture({
    roiLab: { L: 65, a: 16, b: 10, medianA: 16, medianB: 10, validPixelRatio: 0.85 },
  });

  const nonPreg = stratifyRisk({ captures: [modCapture], symptoms: DEFAULT_SYMPTOMS });
  assert.equal(nonPreg.overallTier, "YELLOW");

  const preg = stratifyRisk({
    captures: [modCapture],
    symptoms: { ...DEFAULT_SYMPTOMS, pregnant: "yes" },
  });
  assert.equal(preg.overallTier, "RED");
  assert.equal(preg.anemiaTier, "RED");
});

test("stratifyRisk: severe pallor alone is RED even without symptoms", () => {
  const severeCapture = makeCapture({
    roiLab: { L: 72, a: 10, b: 9, medianA: 10, medianB: 9, validPixelRatio: 0.85 },
  });
  const res = stratifyRisk({ captures: [severeCapture], symptoms: DEFAULT_SYMPTOMS });
  assert.equal(res.overallTier, "RED");
  assert.equal(res.anemiaTier, "RED");
});

test("stratifyRisk: moderate sclera yellowing escalates to RED for dark urine or under5", () => {
  const modSclera = makeCapture({
    site: "sclera",
    roiLab: { L: 85, a: 2, b: 14, medianA: 2, medianB: 14, validPixelRatio: 0.9 },
  });

  assert.equal(
    stratifyRisk({ captures: [modSclera], symptoms: DEFAULT_SYMPTOMS }).overallTier,
    "YELLOW"
  );
  assert.equal(
    stratifyRisk({
      captures: [modSclera],
      symptoms: { ...DEFAULT_SYMPTOMS, darkUrine: true },
    }).overallTier,
    "RED"
  );
  assert.equal(
    stratifyRisk({
      captures: [modSclera],
      symptoms: { ...DEFAULT_SYMPTOMS, ageGroup: "under5" },
    }).overallTier,
    "RED"
  );
});

test("stratifyRisk: AI may escalate normal → moderate, but NEVER downgrade severe", () => {
  const normalCapture = makeCapture();
  const aiMarkedPallor: HematoAiAssessment = {
    captures: [
      {
        captureIndex: 0,
        siteVisible: true,
        siteMatches: true,
        isBlurry: false,
        hasGlare: false,
        pallorObserved: "marked",
        icterusObserved: "none",
        retakeGuidanceBn: "",
      },
    ],
    narrativeBn: "ফ্যাকাশে ভাব দেখা যাচ্ছে।",
  };
  const escalated = stratifyRisk({
    captures: [normalCapture],
    symptoms: DEFAULT_SYMPTOMS,
    aiAssessment: aiMarkedPallor,
  });
  assert.equal(escalated.overallTier, "YELLOW");
  assert.equal(escalated.aiEscalated, true);

  // Severe colorimetry + AI says "none" must remain RED
  const severeCapture = makeCapture({
    roiLab: { L: 72, a: 10, b: 9, medianA: 10, medianB: 9, validPixelRatio: 0.85 },
  });
  const aiNone: HematoAiAssessment = {
    captures: [
      {
        captureIndex: 0,
        siteVisible: true,
        siteMatches: true,
        isBlurry: false,
        hasGlare: false,
        pallorObserved: "none",
        icterusObserved: "none",
        retakeGuidanceBn: "",
      },
    ],
    narrativeBn: "স্বাভাবিক মনে হচ্ছে।",
  };
  const notDowngraded = stratifyRisk({
    captures: [severeCapture],
    symptoms: DEFAULT_SYMPTOMS,
    aiAssessment: aiNone,
  });
  assert.equal(notDowngraded.overallTier, "RED");
  assert.equal(notDowngraded.aiEscalated, false);
});

test("stratifyRisk: auto_estimate flags lowConfidence and raises floor to YELLOW", () => {
  const autoNormal = makeCapture({ referenceMode: "auto_estimate" });
  const res = stratifyRisk({ captures: [autoNormal], symptoms: DEFAULT_SYMPTOMS });
  assert.equal(res.lowConfidence, true);
  assert.equal(res.overallTier, "YELLOW");
});
