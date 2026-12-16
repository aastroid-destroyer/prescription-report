import assert from "node:assert/strict";
import test from "node:test";
import {
  HEMATOSCAN_DISCLAIMER_BN,
  HEMATOSCAN_DISCLAIMER_EN,
  type CaptureInput,
  type HematoSymptoms,
} from "../schemas/hematoscan.schema.js";
import { screenHematology, type HematoScanImage } from "./hematoscan.service.js";

const VALID_CAPTURE: CaptureInput = {
  site: "conjunctiva",
  referenceMode: "white_paper",
  whiteRef: {
    meanRgb: [225, 222, 220],
    luminance: 222,
    stdDev: 4,
    clippedRatio: 0,
  },
  roiLab: {
    L: 60,
    a: 25,
    b: 11,
    medianA: 25,
    medianB: 11,
    validPixelRatio: 0.88,
  },
  quality: {
    blurScore: 95,
    glareRatio: 0.01,
    roiPixelCount: 15000,
  },
};

const SYMPTOMS: HematoSymptoms = {
  pregnant: "not_applicable",
  fatigueDizziness: false,
  darkUrine: false,
  ageGroup: "18_49",
};

const DUMMY_IMAGES: HematoScanImage[] = [
  { captureIndex: 0, kind: "raw", buffer: Buffer.from("raw"), mimeType: "image/jpeg" },
  { captureIndex: 0, kind: "calibrated", buffer: Buffer.from("cal"), mimeType: "image/jpeg" },
];

test("screenHematology triggers deterministic retake when blur fails pre-gate", async () => {
  let aiCalled = false;
  const result = await screenHematology(
    {
      captures: [
        {
          ...VALID_CAPTURE,
          quality: { blurScore: 2, glareRatio: 0, roiPixelCount: 15000 },
        },
      ],
      symptoms: SYMPTOMS,
      images: DUMMY_IMAGES,
    },
    {
      cloudAvailable: () => true,
      runCloudAi: async () => {
        aiCalled = true;
        throw new Error("should not call AI");
      },
    }
  );

  assert.equal(aiCalled, false);
  assert.equal(result.needsRetake, true);
  assert.ok(result.retakeReasonsBn.length > 0);
  assert.equal(result.disclaimerBn, HEMATOSCAN_DISCLAIMER_BN);
  assert.equal(result.disclaimerEn, HEMATOSCAN_DISCLAIMER_EN);
});

test("screenHematology triggers retake when AI quality gate rejects mismatched site", async () => {
  const result = await screenHematology(
    {
      captures: [VALID_CAPTURE],
      symptoms: SYMPTOMS,
      images: DUMMY_IMAGES,
    },
    {
      cloudAvailable: () => true,
      runCloudAi: async () => ({
        modelUsed: "gemini-mock",
        data: {
          captures: [
            {
              captureIndex: 0,
              siteVisible: false,
              siteMatches: false,
              isBlurry: false,
              hasGlare: false,
              pallorObserved: "none",
              icterusObserved: "none",
              retakeGuidanceBn: "চোখের নিচের পাতা দেখা যাচ্ছে না — আবার তুলুন।",
            },
          ],
          narrativeBn: "",
        },
      }),
    }
  );

  assert.equal(result.needsRetake, true);
  assert.equal(result.aiProviderUsed, "gemini");
  assert.ok(result.retakeMessageBn?.includes("চোখের নিচের পাতা"));
});

test("screenHematology degrades gracefully to deterministic rules when Gemini is unavailable", async () => {
  const severeSclera: CaptureInput = {
    ...VALID_CAPTURE,
    site: "sclera",
    roiLab: { L: 84, a: 1, b: 22, medianA: 1, medianB: 22, validPixelRatio: 0.9 },
  };

  const result = await screenHematology(
    {
      captures: [severeSclera],
      symptoms: { ...SYMPTOMS, darkUrine: true },
      images: DUMMY_IMAGES,
    },
    {
      cloudAvailable: () => true,
      runCloudAi: async () => {
        throw new Error("ECONNREFUSED");
      },
    }
  );

  assert.equal(result.needsRetake, false);
  assert.equal(result.overallTier, "RED");
  assert.equal(result.aiProviderUsed, "none");
  assert.ok(result.aiStatusNoteBn?.includes("ক্লাউড AI"));
  assert.ok(result.guidance.referral.testsBn.some((t) => t.includes("Bilirubin")));
  assert.ok(result.voiceSummaryBn.length > 20);
});

test("screenHematology runs cloud AI synthesis and preserves curated diet/referral guidance", async () => {
  const moderateAnemia: CaptureInput = {
    ...VALID_CAPTURE,
    roiLab: { L: 66, a: 16.5, b: 10, medianA: 16.5, medianB: 10, validPixelRatio: 0.88 },
  };

  const result = await screenHematology(
    {
      captures: [moderateAnemia],
      symptoms: SYMPTOMS,
      images: DUMMY_IMAGES,
    },
    {
      cloudAvailable: () => true,
      runCloudAi: async () => ({
        modelUsed: "gemini-test",
        data: {
          captures: [
            {
              captureIndex: 0,
              siteVisible: true,
              siteMatches: true,
              isBlurry: false,
              hasGlare: false,
              pallorObserved: "mild",
              icterusObserved: "none",
              retakeGuidanceBn: "",
            },
          ],
          narrativeBn: "চোখের নিচের পাতায় হালকা ফ্যাকাশে ভাব দেখা যাচ্ছে।",
        },
      }),
    }
  );

  assert.equal(result.needsRetake, false);
  assert.equal(result.overallTier, "YELLOW");
  assert.equal(result.aiProviderUsed, "gemini");
  assert.equal(result.aiModelUsed, "gemini-test");
  assert.equal(result.aiNarrativeBn, "চোখের নিচের পাতায় হালকা ফ্যাকাশে ভাব দেখা যাচ্ছে।");
  assert.ok(result.guidance.cards.some((c) => c.itemsBn.includes("কচু শাক")));
  assert.ok(result.guidance.referral.helplines.some((h) => h.number === "16263"));
});
