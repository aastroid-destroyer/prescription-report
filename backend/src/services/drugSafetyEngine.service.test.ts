import assert from "node:assert/strict";
import test from "node:test";
import {
  MEDISAFE_DISCLAIMER_BN,
  MEDISAFE_DISCLAIMER_EN,
} from "../schemas/medisafe.schema.js";
import { evaluateDeterministicSafety } from "./drugSafetyEngine.service.js";
import {
  getFormularyCount,
  getRulesCount,
  resolveMedicine,
} from "./formulary.service.js";
import { checkMedicineSafety } from "./medisafe.service.js";

function runDeterministicHelper(params: {
  brand: string;
  activeMeds?: string[];
  conditions?: string[];
}) {
  const scanned = resolveMedicine(params.brand);
  const activeMeds = (params.activeMeds ?? []).map((rawName) => ({
    rawName,
    resolved: resolveMedicine(rawName),
  }));
  return evaluateDeterministicSafety({
    scanned,
    rawQueryName: params.brand,
    activeMeds,
    conditions: params.conditions ?? [],
  });
}

test("formulary loads 50 Bangladeshi brands and 15 clinical rules with alias/fuzzy normalization", () => {
  assert.equal(getFormularyCount(), 50);
  assert.equal(getRulesCount(), 15);

  const zimax = resolveMedicine("Zimax 500mg");
  assert.ok(zimax);
  assert.equal(zimax.brandName, "Zimax");
  assert.equal(zimax.genericName, "Azithromycin");
  assert.equal(zimax.isAntibiotic, true);

  const ecosprin = resolveMedicine("Tab. Ecosprin 75mg");
  assert.ok(ecosprin);
  assert.equal(ecosprin.brandName, "Ecosprin");
  assert.equal(ecosprin.genericName, "Aspirin");
  assert.equal(ecosprin.drugClass, "Antiplatelet");

  const fuzzyClofenac = resolveMedicine("Clofenak");
  assert.ok(fuzzyClofenac);
  assert.equal(fuzzyClofenac.brandName, "Clofenac");
  assert.equal(fuzzyClofenac.genericName, "Diclofenac");
});

test("Demo 2A (Heart Patient): Ecosprin + Napa active with Clofenac triggers RED bleeding risk", () => {
  const out = runDeterministicHelper({
    brand: "Clofenac",
    activeMeds: ["Ecosprin 75mg", "Napa 500mg"],
  });

  assert.equal(out.riskLevel, "RED");
  const bleeding = out.findings.find(
    (f) => f.id === "R01_BLEEDING_ANTIPLATELET_NSAID"
  );
  assert.ok(bleeding);
  assert.equal(bleeding.severity, "HIGH");
  assert.equal(bleeding.sourceTag, "VERIFIED_LOCAL_RULE");
});

test("Demo 2B (Duplicate Generic): Ecosprin + Napa active with Ace triggers RED duplicate Paracetamol", () => {
  const out = runDeterministicHelper({
    brand: "Ace",
    activeMeds: ["Ecosprin 75mg", "Napa 500mg"],
  });

  assert.equal(out.riskLevel, "RED");
  const duplicate = out.findings.find((f) => f.id === "DUPLICATE_GENERIC");
  assert.ok(duplicate);
  assert.equal(duplicate.severity, "HIGH");
  assert.equal(duplicate.sourceTag, "VERIFIED_LOCAL_RULE");
  assert.match(duplicate.titleBn, /Paracetamol/);
});

test("Demo 3 (Antibiotic & Absorption Timing): Ciprocin/Zimax with Antacid Plus triggers YELLOW stewardship + 2h spacing", () => {
  const ciproOut = runDeterministicHelper({
    brand: "Ciprocin",
    activeMeds: ["Antacid Plus"],
  });

  assert.equal(ciproOut.riskLevel, "YELLOW");
  assert.equal(ciproOut.stewardship.isAntibiotic, true);
  assert.ok(
    ciproOut.findings.some((f) => f.id === "STEWARDSHIP_ANTIBIOTIC")
  );
  const timing = ciproOut.findings.find(
    (f) => f.id === "R12_ANTIBIOTIC_ABSORPTION_TIMING"
  );
  assert.ok(timing);
  assert.match(timing.actionBn, /২ ঘণ্টা/);

  const zimaxOut = runDeterministicHelper({
    brand: "Zimax",
    activeMeds: ["Antacid Plus"],
  });
  assert.equal(zimaxOut.riskLevel, "YELLOW");
  assert.equal(zimaxOut.stewardship.isAntibiotic, true);
  assert.ok(
    zimaxOut.findings.some((f) => f.id === "R12_ANTIBIOTIC_ABSORPTION_TIMING")
  );
});

test("Demo 4 (Dengue Condition Conflict): Dengue + Voltalin triggers RED NSAID contraindication", () => {
  const out = runDeterministicHelper({
    brand: "Voltalin",
    conditions: ["dengue"],
  });

  assert.equal(out.riskLevel, "RED");
  assert.ok(out.findings.some((f) => f.id === "R04_DENGUE_NSAID"));
});

test("Pregnancy safety: Pregnancy + Doxicap or Warfin triggers RED contraindication", () => {
  const doxicap = runDeterministicHelper({
    brand: "Doxicap",
    conditions: ["pregnancy"],
  });
  assert.equal(doxicap.riskLevel, "RED");
  assert.ok(doxicap.findings.some((f) => f.id === "R06_PREGNANCY_HIGH_RISK"));

  const warfin = runDeterministicHelper({
    brand: "Warfin",
    conditions: ["pregnancy"],
  });
  assert.equal(warfin.riskLevel, "RED");
  assert.ok(warfin.findings.some((f) => f.id === "R06_PREGNANCY_HIGH_RISK"));
});

test("Steroid stewardship & Steroid + NSAID interaction", () => {
  const alone = runDeterministicHelper({
    brand: "Oradexon",
  });
  assert.equal(alone.riskLevel, "YELLOW");
  assert.equal(alone.stewardship.isSteroid, true);
  assert.ok(alone.findings.some((f) => f.id === "STEWARDSHIP_STEROID"));

  const withNsaid = runDeterministicHelper({
    brand: "Oradexon",
    activeMeds: ["Flamex"],
  });
  assert.equal(withNsaid.riskLevel, "RED");
  assert.ok(
    withNsaid.findings.some((f) => f.id === "R09_STEROID_NSAID_ULCER")
  );
});

test("Safe combination (Green): Seclo active + Napa produces GREEN with Bangla summary and disclaimers", async () => {
  const result = await checkMedicineSafety({
    brandQuery: "Napa",
    activeMeds: ["Seclo"],
    conditions: [],
  });

  assert.equal(result.riskLevel, "GREEN");
  assert.equal(result.matchedInFormulary, true);
  assert.equal(result.aiFallbackUsed, false);
  assert.equal(result.aiProviderUsed, "none");
  assert.equal(result.findings.length, 0);
  assert.ok(result.voiceSummaryBn.length > 0);
  assert.equal(result.disclaimerBn, MEDISAFE_DISCLAIMER_BN);
  assert.equal(result.disclaimerEn, MEDISAFE_DISCLAIMER_EN);
});
