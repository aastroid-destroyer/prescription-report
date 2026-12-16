# HematoScan BD — Calibration & Validation Reference

## 1. Provisional Thresholds (`THRESHOLDS_V1` in `backend/src/services/hematoscan/riskStratifier.ts`)

| Site | Condition | Primary Metric | Green (Normal) | Yellow (Moderate) | Red (Severe Sign) |
|---|---|---|---|---|---|
| Palpebral Conjunctiva | Anemia | median `a*` (redness) | `≥ 20` | `14 – 20` | `< 14` |
| Fingernail Bed | Anemia | median `a*` (redness) | `≥ 14` | `9 – 14` | `< 9` |
| Sclera (White of Eye) | Jaundice | median `b*` (yellowness) | `≤ 10` | `10 – 18` | `> 18` |

### Symptom Escalation Rules (Deterministic)
- **Severe colorimetry sign alone** → `RED` (urgent referral).
- **Moderate anemia + pregnant** → `RED`.
- **Moderate jaundice + dark urine** → `RED`.
- **Moderate jaundice + age `< 5` years** → `RED`.
- **Dark urine without scleral sign** → at least `YELLOW`.
- **`auto_estimate` calibration (no white paper)** → flagged `lowConfidence` and raised to minimum `YELLOW`.
- **AI Vision escalation** → may escalate `normal → moderate` when marked pallor/icterus is observed, but may **never downgrade** a deterministic tier.

## 2. Quality Pre-Gate Limits (Client + Server)
- Blur (Laplacian variance on ≤256px grayscale ROI): `< 8` → Retake.
- Flash glare (near-white colourless ratio): `> 8%` → Retake.
- ROI size: `< 400 px` or valid filtered pixel ratio `< 40%` → Retake.
- White-paper reference (when active): clipped ratio `> 30%`, luminance `< 90`, or luma `stdDev > 22` → Retake.

## 3. Built-in Live Demo Walkthroughs (§6 of Blueprint)
All four scenarios are selectable in one tap inside the **হেমাটোস্ক্যান** tab and can also be verified with live smartphone captures or curated open-source photos:
1. **Normal Nailbed + White Paper (Warm Bulb):** Verifies white-balance neutralization (`R_cal = min(255, R × 255 / R_w)`), Before/After crop shift, normal `a*` gauge, and `GREEN` tier.
2. **Pale Conjunctiva (Anemia + Pregnancy + Dizziness):** Triggers `RED` urgent referral to Upazila Health Complex for CBC testing, localized Bangladeshi iron-rich diet cards (কচু শাক, লাল শাক, মলা মাছ, ডিম, গুড়), and Bangla TTS readout.
3. **Icteric Sclera (Jaundice + Dark Urine):** Triggers `RED` urgent referral for Serum Bilirubin testing, jaundice do/don't cards, and helpline links (`16263`, `999`).
4. **Blurry / Flash-Glared Photo:** Triggers deterministic Quality Gate rejection and clean Bangla retake guidance.

## 4. Field Calibration Protocol (Before Community Deployment)
Before tuning `THRESHOLDS_V1` → `THRESHOLDS_V2`:
1. Capture ≥ 30 samples per site across at least 3 phone models under warm indoor LED and daylight alongside a plain white paper sheet.
2. Record calibrated `medianA` / `medianB` alongside paired laboratory CBC (Hb g/dL) and Serum Bilirubin (mg/dL) readings.
3. Adjust `greenLimit` and `redLimit` in `backend/src/services/hematoscan/riskStratifier.ts`, bump `version`, and re-run `npm test` in `backend/`.
