"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Moon,
  Pill,
  Printer,
  RotateCcw,
  ShieldAlert,
  Sun,
  SunMedium,
  Utensils,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { VoicePlayer } from "@/components/VoicePlayer";
import { formatDateBn, toBanglaDigits } from "@/lib/formatBn";
import type {
  MealTiming,
  PrescriptionResult,
  ScheduledDose,
} from "@/types/medical";

interface PrescriptionViewProps {
  result: PrescriptionResult;
  onReset: () => void;
}

function getMealBadgeClass(mealTiming: MealTiming): string {
  switch (mealTiming) {
    case "before_meal":
      return "border-amber-300 bg-amber-50 text-amber-950";
    case "after_meal":
      return "border-[#BAE6FD] bg-[#E0F2FE] text-[#0F172A]";
    case "with_meal":
      return "border-[#CBD5E1] bg-[#F8FAFC] text-[#0F172A]";
    default:
      return "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]";
  }
}

interface TimeSlotColumnProps {
  title: string;
  subtitle: string;
  headerBg: string;
  iconBoxClass: string;
  icon: React.ReactNode;
  doses: ScheduledDose[];
}

function TimeSlotColumn({
  title,
  subtitle,
  headerBg,
  iconBoxClass,
  icon,
  doses,
}: TimeSlotColumnProps) {
  return (
    <Card className="print-only-clean border-[#E2E8F0] bg-white">
      <CardHeader className={`border-b border-[#E2E8F0] px-4 py-3.5 ${headerBg}`}>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div
              className={`flex size-10 shrink-0 items-center justify-center rounded-xl border ${iconBoxClass}`}
            >
              {icon}
            </div>
            <div>
              <CardTitle className="text-base font-bold text-[#0F172A]">
                {title}
              </CardTitle>
              <p className="text-xs font-medium text-[#475569]">{subtitle}</p>
            </div>
          </div>

          <Badge
            variant="outline"
            className="border-[#E2E8F0] bg-white px-2.5 py-0.5 text-xs font-bold text-[#0F172A] tabular-nums"
          >
            {toBanglaDigits(doses.length)}টি ওষুধ
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-4">
        {doses.length === 0 ? (
          <div className="flex min-h-28 flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-center">
            <p className="text-sm font-medium text-[#475569]">
              এই বেলায় কোনো ওষুধ নেই
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {doses.map((dose, index) => (
              <li
                key={`${dose.medicineName}-${index}`}
                className={`rounded-xl border p-3.5 transition-colors ${
                  dose.needsVerification
                    ? "border-amber-300 bg-amber-50/70"
                    : "border-[#E2E8F0] bg-[#F8FAFC]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-[#0F172A] sm:text-[15px]">
                      {dose.medicineName}
                    </p>
                    {dose.strength && (
                      <p className="text-xs font-semibold text-[#475569]">
                        {dose.strength}
                      </p>
                    )}
                  </div>
                  <Badge className="shrink-0 bg-[#0284C7] px-2.5 py-1 text-xs font-bold text-white tabular-nums">
                    {toBanglaDigits(dose.doseCount)}টি
                  </Badge>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className={`gap-1 text-xs font-semibold ${getMealBadgeClass(
                      dose.mealTiming
                    )}`}
                  >
                    <Utensils aria-hidden="true" className="size-3" />
                    <span>{dose.mealTimingBn}</span>
                  </Badge>

                  {dose.needsVerification && (
                    <Badge className="gap-1 bg-amber-600 text-[11px] font-bold text-white">
                      <AlertTriangle aria-hidden="true" className="size-3" />
                      <span>যাচাই করুন</span>
                    </Badge>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function PrescriptionView({
  result,
  onReset,
}: PrescriptionViewProps) {
  return (
    <div className="animate-fade-up space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-[#0F172A] sm:text-xl">
              প্রেসক্রিপশন ডিকোড ফলাফল
            </h2>
            <Badge
              variant="secondary"
              className="border-[#BAE6FD] bg-[#E0F2FE] font-bold text-[#0F172A] tabular-nums"
            >
              {toBanglaDigits(result.medicines.length)}টি ওষুধ পাওয়া গেছে
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-[#475569]">
            তৈরি হয়েছে: {formatDateBn(result.createdAt)} • ইঞ্জিন:{" "}
            {result.processedBy}
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold"
          >
            <Printer aria-hidden="true" className="size-4 text-[#0284C7]" />
            <span>রুটিন প্রিন্ট করুন</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            className="h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold"
          >
            <RotateCcw aria-hidden="true" className="size-4 text-[#475569]" />
            <span>নতুন স্ক্যান</span>
          </Button>
        </div>
      </div>

      {/* Low-Confidence Guardrail Warning Banner */}
      {result.hasLowConfidenceItems && (
        <Alert className="border-2 border-amber-400 bg-amber-50 text-amber-950 shadow-xs">
          <ShieldAlert aria-hidden="true" className="size-5 text-amber-700" />
          <AlertTitle className="text-sm font-bold text-amber-950 sm:text-base">
            হাতের লেখা অস্পষ্ট — অনুগ্রহ করে ফার্মাসিস্ট বা ডাক্তারের সাথে যাচাই করুন
          </AlertTitle>
          <AlertDescription className="text-xs leading-relaxed text-amber-900 sm:text-sm">
            সুরক্ষার স্বার্থে অস্পষ্ট ওষুধের নাম অনুমান করা হয়নি। নিচে হলুদ চিহ্নিত ওষুধগুলো খাওয়ার আগে অবশ্যই ফার্মাসিস্ট বা চিকিৎসককে দেখিয়ে নিশ্চিত হয়ে নিন।
          </AlertDescription>
        </Alert>
      )}

      {/* Bangla Voice Read-Aloud */}
      <VoicePlayer
        text={result.voiceSummaryBn}
        label="শুনুন (Listen in Bangla — দৈনিক ওষুধের নিয়ম)"
      />

      {/* Visual Morning / Noon / Night Daily Schedule */}
      <section aria-label="দৈনিক ওষুধের সময়সূচী" className="space-y-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0284C7]">
            <CalendarClock aria-hidden="true" className="size-4" />
          </span>
          <h3 className="text-base font-bold text-[#0F172A] sm:text-lg">
            দৈনিক ভিজ্যুয়াল ওষুধের সময়সূচী (সকাল • দুপুর • রাত)
          </h3>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <TimeSlotColumn
            title="সকাল (Morning)"
            subtitle="ঘুম থেকে ওঠার পর / নাস্তা"
            headerBg="bg-[#F8FAFC]"
            iconBoxClass="border-amber-200 bg-amber-50 text-amber-700"
            icon={<Sun aria-hidden="true" className="size-5" />}
            doses={result.dailySchedule.morning}
          />
          <TimeSlotColumn
            title="দুপুর (Noon)"
            subtitle="দুপুরের খাবারের আগে বা পরে"
            headerBg="bg-[#E0F2FE]/55"
            iconBoxClass="border-[#BAE6FD] bg-white text-[#0284C7]"
            icon={<SunMedium aria-hidden="true" className="size-5" />}
            doses={result.dailySchedule.noon}
          />
          <TimeSlotColumn
            title="রাত (Night)"
            subtitle="রাতের খাবার বা ঘুমানোর আগে"
            headerBg="bg-[#F8FAFC]"
            iconBoxClass="border-[#BAE6FD] bg-[#E0F2FE] text-[#0F172A]"
            icon={<Moon aria-hidden="true" className="size-5" />}
            doses={result.dailySchedule.night}
          />
        </div>
      </section>

      {/* Detailed Medicine Breakdown */}
      <section aria-label="ওষুধের বিস্তারিত তালিকা" className="space-y-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0284C7]">
            <Pill aria-hidden="true" className="size-4" />
          </span>
          <h3 className="text-base font-bold text-[#0F172A] sm:text-lg">
            বিস্তারিত ওষুধ ও নির্দেশনা
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {result.medicines.map((med, idx) => (
            <Card
              key={`${med.name}-${idx}`}
              className={`print-only-clean ${
                med.needsVerification
                  ? "border-2 border-amber-400 bg-amber-50/35"
                  : "border-[#E2E8F0] bg-white"
              }`}
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-[#0F172A]">
                        {med.name}
                      </h4>
                      {med.strength && (
                        <Badge
                          variant="outline"
                          className="border-[#E2E8F0] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A]"
                        >
                          {med.strength}
                        </Badge>
                      )}
                    </div>
                    {med.genericName && (
                      <p className="mt-1 text-xs font-medium text-[#475569]">
                        জেনেরিক: {med.genericName}
                      </p>
                    )}
                  </div>

                  <Badge
                    variant="outline"
                    className={`shrink-0 text-xs font-bold tabular-nums ${
                      med.needsVerification
                        ? "border-amber-400 bg-amber-100 text-amber-950"
                        : "border-emerald-200 bg-emerald-50 text-emerald-900"
                    }`}
                  >
                    {med.needsVerification ? (
                      <span className="flex items-center gap-1">
                        <AlertTriangle aria-hidden="true" className="size-3" />
                        যাচাই প্রয়োজন
                      </span>
                    ) : (
                      <span className="flex items-center gap-1">
                        <CheckCircle2 aria-hidden="true" className="size-3" />
                        নিশ্চিত ({Math.round(med.confidenceScore * 100)}%)
                      </span>
                    )}
                  </Badge>
                </div>

                <Separator className="my-3.5 bg-[#E2E8F0]" />

                <div className="grid grid-cols-3 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                    <span className="block text-[11px] font-medium text-[#475569]">
                      ডোজ কোড
                    </span>
                    <span className="mt-0.5 block break-words font-bold text-[#0F172A] tabular-nums">
                      {med.rawDosage}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/55 p-2.5">
                    <span className="block text-[11px] font-medium text-[#475569]">
                      খাবার সময়
                    </span>
                    <span className="mt-0.5 block break-words font-bold text-[#0369A1]">
                      {med.mealTimingBn}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                    <span className="block text-[11px] font-medium text-[#475569]">
                      মেয়াদ
                    </span>
                    <span className="mt-0.5 block break-words font-bold text-[#0F172A]">
                      {med.durationBn}
                    </span>
                  </div>
                </div>

                <p className="mt-3.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
                  {med.purposeSimpleBn}
                </p>

                {med.needsVerification && med.warningBn && (
                  <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-100/80 p-3 text-xs font-semibold text-amber-950">
                    <AlertTriangle
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-amber-700"
                    />
                    <span>{med.warningBn}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* General Doctor Advice */}
      {result.generalAdviceBn.length > 0 && (
        <Card className="print-only-clean border-[#E2E8F0] bg-white">
          <CardHeader className="px-5 pt-5 pb-2.5">
            <CardTitle className="flex items-center gap-2.5 text-base font-bold text-[#0F172A]">
              <span className="flex size-8 items-center justify-center rounded-lg bg-[#E0F2FE] text-[#0284C7]">
                <ClipboardList aria-hidden="true" className="size-4" />
              </span>
              <span>ডাক্তারের সাধারণ পরামর্শ</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="px-5 pt-1 pb-5">
            <ul className="space-y-2">
              {result.generalAdviceBn.map((advice, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-[#475569]"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-[#38BDF8]"
                  />
                  <span className="text-[#0F172A]">{advice}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* Permanent Clinical Disclaimer Footer */}
      <div className="rounded-2xl border border-[#BAE6FD] bg-[#E0F2FE]/60 px-5 py-3.5 text-center text-xs font-semibold text-[#0F172A]">
        {result.disclaimerBn}
      </div>
    </div>
  );
}
