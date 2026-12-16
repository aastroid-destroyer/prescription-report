import assert from "node:assert/strict";
import test from "node:test";
import { deltaE76, rgbToLab, type Lab, type RGB } from "./colorScience";
import { computeRoiLabStats } from "./roiStats";
import { evaluateQuality, glareRatio, laplacianVariance } from "./qualityMetrics";
import {
  applyWhiteBalance,
  calibratePixel,
  evaluateWhiteReference,
  sampleWhiteReference,
} from "./whiteBalance";

// ---------- helpers ----------

function linearToSrgb(c: number): number {
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, v)) * 255);
}
function srgbToLinear(c255: number): number {
  const c = c255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Simulates a camera capturing a surface under a coloured illuminant (physically, in linear light). */
function underLight(rgb: RGB, illuminant: RGB): RGB {
  return [
    linearToSrgb(srgbToLinear(rgb[0]) * illuminant[0]),
    linearToSrgb(srgbToLinear(rgb[1]) * illuminant[1]),
    linearToSrgb(srgbToLinear(rgb[2]) * illuminant[2]),
  ];
}

function solidPatch(rgb: RGB, pixels = 400): Uint8ClampedArray {
  const out = new Uint8ClampedArray(pixels * 4);
  for (let i = 0; i < pixels; i += 1) {
    out.set([rgb[0], rgb[1], rgb[2], 255], i * 4);
  }
  return out;
}

function assertClose(actual: number, expected: number, tol: number, label: string) {
  assert.ok(
    Math.abs(actual - expected) <= tol,
    `${label}: expected ${expected} ± ${tol}, got ${actual}`
  );
}

const NEUTRAL: RGB = [1, 1, 1];
const WARM_BULB: RGB = [1.0, 0.78, 0.5]; // ~2700K tungsten / warm LED cast
const COOL_DAYLIGHT: RGB = [0.78, 0.9, 1.0]; // ~6500K+ overcast / cool LED cast
const PAPER: RGB = [242, 242, 240];

const HEALTHY_CONJUNCTIVA: RGB = [196, 104, 108];
const PALE_CONJUNCTIVA: RGB = [222, 176, 168];
const ICTERIC_SCLERA: RGB = [226, 210, 150];

// ---------- CIELAB reference values ----------

test("sRGB → CIELAB matches published reference values", () => {
  const white = rgbToLab([255, 255, 255]);
  assertClose(white.L, 100, 0.01, "white L*");
  assertClose(white.a, 0, 0.01, "white a*");
  assertClose(white.b, 0, 0.01, "white b*");

  const black = rgbToLab([0, 0, 0]);
  assertClose(black.L, 0, 0.01, "black L*");

  const red = rgbToLab([255, 0, 0]);
  assertClose(red.L, 53.24, 0.05, "red L*");
  assertClose(red.a, 80.09, 0.05, "red a*");
  assertClose(red.b, 67.2, 0.05, "red b*");

  const yellow = rgbToLab([255, 255, 0]);
  assertClose(yellow.L, 97.14, 0.05, "yellow L*");
  assertClose(yellow.a, -21.55, 0.05, "yellow a*");
  assertClose(yellow.b, 94.48, 0.05, "yellow b*");
});

test("a* separates healthy vs pale conjunctiva; b* flags icteric sclera", () => {
  assert.ok(rgbToLab(HEALTHY_CONJUNCTIVA).a > rgbToLab(PALE_CONJUNCTIVA).a + 10);
  assert.ok(rgbToLab(ICTERIC_SCLERA).b > 25);
});

// ---------- white balance ----------

test("calibration formula R_cal = min(255, R × 255 / R_w) is applied channel-wise", () => {
  const out = calibratePixel([100, 100, 100], [200, 250, 255]);
  assertClose(out[0], 127.5, 1e-9, "R");
  assertClose(out[1], 102, 1e-9, "G");
  assertClose(out[2], 100, 1e-9, "B");
  assert.deepEqual(calibratePixel([250, 10, 10], [200, 200, 200])[0], 255, "clamped to 255");
});

for (const [name, light] of [
  ["warm bulb", WARM_BULB],
  ["cool daylight", COOL_DAYLIGHT],
] as const) {
  test(`colour stabilisation under ${name}: calibrated ΔE < 3 vs neutral baseline`, () => {
    for (const tissue of [HEALTHY_CONJUNCTIVA, PALE_CONJUNCTIVA, ICTERIC_SCLERA]) {
      const baselineWhite = sampleWhiteReference(solidPatch(underLight(PAPER, NEUTRAL)));
      const baseline = applyWhiteBalance(solidPatch(underLight(tissue, NEUTRAL), 4), baselineWhite.meanRgb);
      const baselineLab = rgbToLab([baseline[0], baseline[1], baseline[2]]);

      const castWhite = sampleWhiteReference(solidPatch(underLight(PAPER, light)));
      const castRaw = underLight(tissue, light);
      const castCal = applyWhiteBalance(solidPatch(castRaw, 4), castWhite.meanRgb);
      const castLab: Lab = rgbToLab([castCal[0], castCal[1], castCal[2]]);

      const uncorrected = deltaE76(rgbToLab(castRaw), baselineLab);
      const corrected = deltaE76(castLab, baselineLab);

      assert.ok(uncorrected > 8, `cast should visibly distort colour (ΔE=${uncorrected.toFixed(2)})`);
      assert.ok(corrected < 3, `calibrated ΔE should be < 3, got ${corrected.toFixed(2)} for ${tissue}`);
    }
  });
}

test("trimmed white sampling ignores glints and shadows", () => {
  const patch = solidPatch([230, 220, 200], 1000);
  for (let i = 0; i < 30; i += 1) patch.set([255, 255, 255, 255], i * 4); // glints
  for (let i = 30; i < 60; i += 1) patch.set([40, 40, 40, 255], i * 4); // shadow
  const stats = sampleWhiteReference(patch);
  assert.deepEqual(stats.meanRgb, [230, 220, 200]);
  assert.equal(evaluateWhiteReference(stats).length, 0);
});

test("white reference gates reject overexposed, dark, and uneven paper", () => {
  assert.ok(evaluateWhiteReference(sampleWhiteReference(solidPatch([255, 255, 255]))).includes("overexposed"));
  assert.ok(evaluateWhiteReference(sampleWhiteReference(solidPatch([60, 55, 50]))).includes("too_dark"));

  const uneven = new Uint8ClampedArray(1000 * 4);
  for (let i = 0; i < 1000; i += 1) {
    const v = i % 2 === 0 ? 120 : 220;
    uneven.set([v, v, v, 255], i * 4);
  }
  assert.ok(evaluateWhiteReference(sampleWhiteReference(uneven)).includes("uneven"));

  // Skin placed inside white reference box is rejected as not_neutral, while warm-lit paper passes
  assert.ok(
    evaluateWhiteReference(sampleWhiteReference(solidPatch([200, 142, 119]))).includes(
      "not_neutral"
    )
  );
  assert.equal(
    evaluateWhiteReference(sampleWhiteReference(solidPatch([238, 216, 176]))).length,
    0
  );
});

// ---------- ROI stats ----------

test("ROI stats drop specular highlights, dark pixels, and scleral vessels", () => {
  const roi = solidPatch(ICTERIC_SCLERA, 1000);
  for (let i = 0; i < 100; i += 1) roi.set([255, 255, 255, 255], i * 4); // glare
  for (let i = 100; i < 200; i += 1) roi.set([10, 8, 8, 255], i * 4); // lashes
  for (let i = 200; i < 300; i += 1) roi.set([200, 60, 60, 255], i * 4); // vessel
  const stats = computeRoiLabStats(roi, "sclera");
  const expected = rgbToLab(ICTERIC_SCLERA);
  assertClose(stats.medianB, expected.b, 0.05, "median b*");
  assertClose(stats.validPixelRatio, 0.7, 0.01, "valid ratio");
});

// ---------- quality ----------

test("Laplacian variance distinguishes sharp edges from flat/blurred patches", () => {
  const w = 32;
  const h = 32;
  const sharp = new Uint8ClampedArray(w * h * 4);
  const flat = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const v = (x + y) % 2 === 0 ? 30 : 220;
      sharp.set([v, v, v, 255], (y * w + x) * 4);
      flat.set([128, 128, 128, 255], (y * w + x) * 4);
    }
  }
  const sharpScore = laplacianVariance(sharp, w, h);
  const flatScore = laplacianVariance(flat, w, h);
  assert.ok(sharpScore > 1000);
  assert.equal(flatScore, 0);
  assert.ok(evaluateQuality({ blurScore: flatScore, glareRatio: 0, roiPixelCount: 1024 }).includes("blurry"));
});

test("glare ratio detects flash hot-spots", () => {
  const roi = solidPatch(HEALTHY_CONJUNCTIVA, 100);
  for (let i = 0; i < 20; i += 1) roi.set([252, 250, 249, 255], i * 4);
  assert.equal(glareRatio(roi), 0.2);
  assert.ok(evaluateQuality({ blurScore: 50, glareRatio: 0.2, roiPixelCount: 1000 }).includes("glare"));
});
