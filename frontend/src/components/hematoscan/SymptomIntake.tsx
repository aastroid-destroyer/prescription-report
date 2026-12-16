"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type {
  AgeGroup,
  HematoSymptoms,
  PregnancyStatus,
} from "@/types/hematoscan";

interface SymptomIntakeProps {
  symptoms: HematoSymptoms;
  onChange: (next: HematoSymptoms) => void;
}

const PREGNANCY_OPTIONS: Array<{ value: PregnancyStatus; labelBn: string }> = [
  { value: "yes", labelBn: "হ্যাঁ, গর্ভবতী" },
  { value: "no", labelBn: "না" },
  { value: "not_applicable", labelBn: "প্রযোজ্য নয়" },
];

const AGE_OPTIONS: Array<{ value: AgeGroup; labelBn: string }> = [
  { value: "under5", labelBn: "৫ বছরের কম" },
  { value: "5_17", labelBn: "৫–১৭ বছর" },
  { value: "18_49", labelBn: "১৮–৪৯ বছর" },
  { value: "50_plus", labelBn: "৫০+ বছর" },
];

export function SymptomIntake({ symptoms, onChange }: SymptomIntakeProps) {
  return (
    <Card className="border-[#E2E8F0] bg-white">
      <CardContent className="space-y-5 p-5 sm:p-6">
        <div>
          <div className="flex items-center gap-2">
            <Badge
              variant="secondary"
              className="border-[#BAE6FD] bg-[#E0F2FE] text-[11px] font-bold text-[#0F172A]"
            >
              ধাপ ৩
            </Badge>
            <h3 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
              ৪-প্রশ্নের লক্ষণ তালিকা (Clinical Intake)
            </h3>
          </div>
          <p className="mt-1 text-xs text-[#475569]">
            রং-পরিমাপের সাথে এই ৪টি তথ্য মিলিয়ে সঠিক ঝুঁকি নির্ধারণ করা হয়।
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Q1: Pregnancy Status */}
          <fieldset className="space-y-2">
            <legend className="block text-xs font-bold text-[#0F172A]">
              ক) বর্তমানে গর্ভাবস্থা আছে কি? (Pregnancy Status)
            </legend>
            <div className="grid grid-cols-3 gap-2">
              {PREGNANCY_OPTIONS.map((opt) => {
                const active = symptoms.pregnant === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...symptoms, pregnant: opt.value })}
                    className={`min-h-10 cursor-pointer rounded-xl border px-2.5 py-2 text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none ${
                      active
                        ? "border-[#38BDF8] bg-[#38BDF8] text-[#0F172A] shadow-2xs"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#38BDF8] hover:bg-[#E0F2FE]/50 hover:text-[#0F172A]"
                    }`}
                  >
                    {opt.labelBn}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Q2: Age Group */}
          <fieldset className="space-y-2">
            <legend className="block text-xs font-bold text-[#0F172A]">
              খ) বয়স কত? (Age Group)
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {AGE_OPTIONS.map((opt) => {
                const active = symptoms.ageGroup === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onChange({ ...symptoms, ageGroup: opt.value })}
                    className={`min-h-10 cursor-pointer rounded-xl border px-2 py-2 text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none ${
                      active
                        ? "border-[#38BDF8] bg-[#38BDF8] text-[#0F172A] shadow-2xs"
                        : "border-[#E2E8F0] bg-white text-[#475569] hover:border-[#38BDF8] hover:bg-[#E0F2FE]/50 hover:text-[#0F172A]"
                    }`}
                  >
                    {opt.labelBn}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Q3: Fatigue / Dizziness */}
          <button
            type="button"
            aria-pressed={symptoms.fatigueDizziness}
            onClick={() =>
              onChange({
                ...symptoms,
                fatigueDizziness: !symptoms.fatigueDizziness,
              })
            }
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none ${
              symptoms.fatigueDizziness
                ? "border-amber-400 bg-amber-50"
                : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#38BDF8] hover:bg-[#E0F2FE]/35"
            }`}
          >
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#0F172A]">
                গ) অতিরিক্ত ক্লান্তি, দুর্বলতা বা মাথা ঘোরা?
              </p>
              <p className="text-[11px] text-[#475569]">
                Fatigue, shortness of breath, or dizziness
              </p>
            </div>
            <Badge
              variant="outline"
              className={
                symptoms.fatigueDizziness
                  ? "border-amber-400 bg-amber-100 font-bold text-amber-950"
                  : "border-[#E2E8F0] bg-white font-semibold text-[#475569]"
              }
            >
              {symptoms.fatigueDizziness ? "হ্যাঁ" : "না"}
            </Badge>
          </button>

          {/* Q4: Dark Urine */}
          <button
            type="button"
            aria-pressed={symptoms.darkUrine}
            onClick={() =>
              onChange({ ...symptoms, darkUrine: !symptoms.darkUrine })
            }
            className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none ${
              symptoms.darkUrine
                ? "border-[#DC2626] bg-[#FEF2F2]"
                : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#38BDF8] hover:bg-[#E0F2FE]/35"
            }`}
          >
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-[#0F172A]">
                ঘ) গাঢ় হলুদ বা চা-রঙের প্রস্রাব হচ্ছে কি?
              </p>
              <p className="text-[11px] text-[#475569]">
                Dark yellow or tea-colored urine (jaundice indicator)
              </p>
            </div>
            <Badge
              variant="outline"
              className={
                symptoms.darkUrine
                  ? "border-[#FECACA] bg-[#DC2626] font-bold text-white"
                  : "border-[#E2E8F0] bg-white font-semibold text-[#475569]"
              }
            >
              {symptoms.darkUrine ? "হ্যাঁ" : "না"}
            </Badge>
          </button>
        </div>
      </CardContent>
    </Card>
  );
}
