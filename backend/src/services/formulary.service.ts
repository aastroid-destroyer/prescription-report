import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  FormularyMedicineSchema,
  InteractionRuleSchema,
  type FormularyMedicine,
  type InteractionRule,
} from "../schemas/medisafe.schema.js";

const MEDICINES_PATH = fileURLToPath(
  new URL("../../data/bd_medicines.json", import.meta.url)
);
const INTERACTIONS_PATH = fileURLToPath(
  new URL("../../data/drug_interactions.json", import.meta.url)
);

function loadFormulary(): FormularyMedicine[] {
  const raw = fs.readFileSync(MEDICINES_PATH, "utf8");
  const parsed = JSON.parse(raw) as unknown;
  return z.array(FormularyMedicineSchema).parse(parsed);
}

function loadInteractionRules(): InteractionRule[] {
  const raw = fs.readFileSync(INTERACTIONS_PATH, "utf8");
  const parsed = JSON.parse(raw) as unknown;
  return z.array(InteractionRuleSchema).parse(parsed);
}

const FORMULARY: FormularyMedicine[] = loadFormulary();
const INTERACTION_RULES: InteractionRule[] = loadInteractionRules();

export function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/\b(?:tab|tablet|tablets|cap|capsule|capsules|syp|syrup|susp|suspension|inj|injection|drops|gel|cream)\.?\b/g, " ")
    .replace(/\b\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?\s*(?:mg|mcg|gm|g|ml|iu|%)\b/g, " ")
    .replace(/(?:\s+\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?)+\s*$/g, " ")
    .replace(/[^a-z0-9+]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function compactText(input: string): string {
  return normalizeText(input).replace(/\s+/g, "");
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

function matchByBrandOrAlias(
  rawCandidate: string
): FormularyMedicine | null {
  const trimmed = rawCandidate.trim().toLowerCase();
  if (!trimmed) return null;

  // 1. Exact case-insensitive match on brandName or aliases
  for (const med of FORMULARY) {
    if (med.brandName.toLowerCase() === trimmed) return med;
    if (med.aliases.some((alias) => alias.toLowerCase() === trimmed)) {
      return med;
    }
  }

  // 2. Dosage/form-stripped normalized match on brandName or aliases
  const norm = normalizeText(rawCandidate);
  const compact = compactText(rawCandidate);
  if (!norm) return null;

  for (const med of FORMULARY) {
    if (
      normalizeText(med.brandName) === norm ||
      compactText(med.brandName) === compact
    ) {
      return med;
    }
    if (
      med.aliases.some(
        (alias) =>
          normalizeText(alias) === norm || compactText(alias) === compact
      )
    ) {
      return med;
    }
  }

  // 3. Exact/normalized match on genericName
  for (const med of FORMULARY) {
    if (
      med.genericName.toLowerCase() === trimmed ||
      normalizeText(med.genericName) === norm ||
      compactText(med.genericName) === compact
    ) {
      return med;
    }
  }

  // 4. Bounded Levenshtein fuzzy match on brandName & aliases
  let bestMatch: FormularyMedicine | null = null;
  let bestDist = Infinity;
  const maxAllowed = compact.length >= 7 ? 2 : compact.length >= 4 ? 1 : 0;

  if (maxAllowed > 0) {
    for (const med of FORMULARY) {
      const candidates = [med.brandName, ...med.aliases];
      for (const candidate of candidates) {
        const target = compactText(candidate);
        if (!target) continue;
        const dist = levenshtein(compact, target);
        if (dist <= maxAllowed && dist < bestDist) {
          bestDist = dist;
          bestMatch = med;
        }
      }
    }
  }

  return bestMatch;
}

export function resolveMedicine(
  query: string,
  extractedGeneric?: string
): FormularyMedicine | null {
  const fromQuery = matchByBrandOrAlias(query);
  if (fromQuery) return fromQuery;

  if (extractedGeneric && extractedGeneric.trim()) {
    return matchByBrandOrAlias(extractedGeneric);
  }

  return null;
}

export function searchBrands(q?: string, limit = 50): FormularyMedicine[] {
  const safeLimit = Math.max(1, Math.min(limit, 100));
  const query = q?.trim().toLowerCase() || "";
  if (!query) {
    return FORMULARY.slice(0, safeLimit);
  }

  const normQuery = normalizeText(query);
  const scored: Array<{ med: FormularyMedicine; score: number }> = [];

  for (const med of FORMULARY) {
    const brandLower = med.brandName.toLowerCase();
    const genericLower = med.genericName.toLowerCase();
    const classLower = med.drugClass.toLowerCase();

    if (brandLower === query || brandLower === normQuery) {
      scored.push({ med, score: 100 });
      continue;
    }
    if (brandLower.startsWith(query) || (normQuery && brandLower.startsWith(normQuery))) {
      scored.push({ med, score: 85 });
      continue;
    }
    if (
      med.aliases.some(
        (a) => a.toLowerCase().includes(query) || (normQuery && normalizeText(a).includes(normQuery))
      )
    ) {
      scored.push({ med, score: 70 });
      continue;
    }
    if (genericLower.includes(query) || classLower.includes(query)) {
      scored.push({ med, score: 50 });
      continue;
    }
    if (brandLower.includes(query)) {
      scored.push({ med, score: 40 });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || a.med.brandName.localeCompare(b.med.brandName))
    .slice(0, safeLimit)
    .map((entry) => entry.med);
}

export function getAllFormularyMedicines(): readonly FormularyMedicine[] {
  return FORMULARY;
}

export function getFormularyCount(): number {
  return FORMULARY.length;
}

export function getInteractionRules(): readonly InteractionRule[] {
  return INTERACTION_RULES;
}

export function getRulesCount(): number {
  return INTERACTION_RULES.length;
}
