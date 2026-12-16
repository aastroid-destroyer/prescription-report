"use client";

import { useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Printer,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VoicePlayer } from "@/components/VoicePlayer";
import { formatDateBn, toBanglaDigits } from "@/lib/formatBn";
import type {
  LabReportResult,
  LabTestItem,
  LabTestStatus,
} from "@/types/medical";

interface LabReportViewProps {
  result: LabReportResult;
  onReset: () => void;
}

function getStatusStyles(status: LabTestStatus) {
  switch (status) {
    case "critical":
      return {
        card: "border-[#E2E8F0] border-l-4 border-l-[#DC2626] bg-white",
        badge: "bg-[#DC2626] text-white",
        value: "text-[#DC2626]",
        dot: "bg-[#DC2626] ring-[#FECACA]",
      };
    case "high":
      return {
        card: "border-[#E2E8F0] border-l-4 border-l-[#DC2626] bg-white",
        badge: "bg-[#DC2626] text-white",
        value: "text-[#B91C1C]",
        dot: "bg-[#DC2626] ring-[#FECACA]",
      };
    case "low":
      return {
        card: "border-[#E2E8F0] border-l-4 border-l-amber-500 bg-white",
        badge: "border border-amber-300 bg-amber-100 text-amber-950",
        value: "text-amber-800",
        dot: "bg-amber-500 ring-amber-200",
      };
    case "normal":
      return {
        card: "border-[#E2E8F0] border-l-4 border-l-emerald-500 bg-white",
        badge: "border border-emerald-200 bg-emerald-50 text-emerald-900",
        value: "text-emerald-700",
        dot: "bg-emerald-600 ring-emerald-200",
      };
    default:
      return {
        card: "border-[#E2E8F0] border-l-4 border-l-[#94A3B8] bg-white",
        badge: "border border-[#E2E8F0] bg-[#F1F5F9] text-[#475569]",
        value: "text-[#475569]",
        dot: "bg-[#64748B] ring-[#E2E8F0]",
      };
  }
}

function ReferenceRangeGauge({ test }: { test: LabTestItem }) {
  const { patientValueNum, refMin, refMax, status } = test;
  if (patientValueNum === null || (refMin === null && refMax === null)) {
    return null;
  }

  let markerPercent = 50;
  let normalStart = 25;
  let normalEnd = 75;

  if (refMin !== null && refMax !== null && refMax > refMin) {
    const span = refMax - refMin;
    const scaleMin = refMin - span * 0.6;
    const scaleMax = refMax + span * 0.6;
    const total = scaleMax - scaleMin;
    normalStart = ((refMin - scaleMin) / total) * 100;
    normalEnd = ((refMax - scaleMin) / total) * 100;
    markerPercent = Math.min(
      96,
      Math.max(4, ((patientValueNum - scaleMin) / total) * 100)
    );
  } else if (refMax !== null && refMax > 0) {
    normalStart = 0;
    normalEnd = 62;
    const scaleMax = refMax * 1.6;
    markerPercent = Math.min(
      96,
      Math.max(4, (patientValueNum / scaleMax) * 100)
    );
  } else if (refMin !== null && refMin > 0) {
    normalStart = 38;
    normalEnd = 100;
    const scaleMax = refMin * 1.8;
    markerPercent = Math.min(
      96,
      Math.max(4, (patientValueNum / scaleMax) * 100)
    );
  }

  const styles = getStatusStyles(status);

  return (
    <div className="mt-3.5 space-y-1.5">
      <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[#E2E8F0]">
        <div
          className="absolute top-0 bottom-0 bg-emerald-200"
          style={{
            left: `${normalStart}%`,
            width: `${Math.max(8, normalEnd - normalStart)}%`,
          }}
        />
        <div
          className={`absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-4 ${styles.dot}`}
          style={{ left: `${markerPercent}%` }}
        />
      </div>
      <div className="flex justify-between text-[11px] font-semibold text-[#475569]">
        <span>কম</span>
        <span className="text-emerald-700">স্বাভাবিক সীমা</span>
        <span>বেশি</span>
      </div>
    </div>
  );
}

export function LabReportView({ result, onReset }: LabReportViewProps) {
  const [filter, setFilter] = useState<"all" | "abnormal" | "normal">("all");

  const normalCount = result.tests.filter((t) => t.status === "normal").length;
  const filteredTests = result.tests.filter((t) => {
    if (filter === "abnormal") {
      return (
        t.status === "high" || t.status === "low" || t.status === "critical"
      );
    }
    if (filter === "normal") {
      return t.status === "normal";
    }
    return true;
  });

  return (
    <div className="animate-fade-up space-y-6">
      {/* Header Summary Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-lg font-extrabold text-[#0F172A] sm:text-xl">
              {result.reportCategory}
            </h2>
            {result.abnormalCount > 0 ? (
              <Badge className="bg-[#DC2626] font-bold text-white tabular-nums">
                {toBanglaDigits(result.abnormalCount)}টি অস্বাভাবিক ফলাফল
              </Badge>
            ) : (
              <Badge className="bg-emerald-600 font-bold text-white">
                সব স্বাভাবিক
              </Badge>
            )}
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
            <span>রিপোর্ট প্রিন্ট</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            className="h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold"
          >
            <RotateCcw aria-hidden="true" className="size-4 text-[#475569]" />
            <span>নতুন রিপোর্ট</span>
          </Button>
        </div>
      </div>

      {/* Swiss Clinical KPI Strip */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <Card className="border-[#E2E8F0] bg-white">
          <div className="h-1 w-full bg-[#38BDF8]" />
          <CardContent className="p-3 text-center sm:p-5">
            <p className="text-xs font-semibold text-[#475569]">মোট পরীক্ষা</p>
            <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A] tabular-nums sm:text-3xl">
              {toBanglaDigits(result.tests.length)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white">
          <div className="h-1 w-full bg-emerald-500" />
          <CardContent className="p-3 text-center sm:p-5">
            <p className="text-xs font-semibold text-[#475569]">স্বাভাবিক</p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums sm:text-3xl">
              {toBanglaDigits(normalCount)}
            </p>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white">
          <div
            className={`h-1 w-full ${
              result.abnormalCount > 0 ? "bg-[#DC2626]" : "bg-[#E2E8F0]"
            }`}
          />
          <CardContent className="p-3 text-center sm:p-5">
            <p className="text-xs font-semibold text-[#475569]">সীমার বাইরে</p>
            <p
              className={`mt-1.5 text-2xl font-extrabold tabular-nums sm:text-3xl ${
                result.abnormalCount > 0 ? "text-[#DC2626]" : "text-[#0F172A]"
              }`}
            >
              {toBanglaDigits(result.abnormalCount)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Low Confidence Warning */}
      {result.hasLowConfidenceItems && (
        <Alert className="border-2 border-amber-400 bg-amber-50 text-amber-950">
          <ShieldAlert aria-hidden="true" className="size-5 text-amber-700" />
          <AlertTitle className="font-bold text-amber-950">
            কিছু মান অস্পষ্ট — অনুগ্রহ করে ল্যাব বা ডাক্তারের সাথে যাচাই করুন
          </AlertTitle>
          <AlertDescription className="text-xs text-amber-900 sm:text-sm">
            রিপোর্টের অস্পষ্ট অংশগুলো মূল কাগজের সাথে মিলিয়ে দেখার পরামর্শ দেওয়া হচ্ছে।
          </AlertDescription>
        </Alert>
      )}

      {/* Voice Read-Aloud */}
      <VoicePlayer
        text={result.voiceSummaryBn}
        label="শুনুন (Listen in Bangla — রিপোর্টের সারাংশ)"
      />

      {/* Overall Bangla Summary Card */}
      <Card className="print-only-clean border-[#E2E8F0] border-l-4 border-l-[#38BDF8] bg-white">
        <CardContent className="p-5">
          <div className="flex items-start gap-3.5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
              <Activity aria-hidden="true" className="size-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F172A] sm:text-base">
                সহজ বাংলায় রিপোর্টের মূল সারাংশ
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                {result.overallSummaryBn}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filter Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-base font-bold text-[#0F172A] sm:text-lg">
          পরীক্ষাভিত্তিক ফলাফল ও রেফারেন্স রেঞ্জ
        </h3>

        <div
          role="group"
          aria-label="ল্যাব পরীক্ষার ফিল্টার"
          className="flex items-center gap-1 rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          {(
            [
              { key: "all", label: `সব (${toBanglaDigits(result.tests.length)})` },
              {
                key: "abnormal",
                label: `অস্বাভাবিক (${toBanglaDigits(result.abnormalCount)})`,
              },
              {
                key: "normal",
                label: `স্বাভাবিক (${toBanglaDigits(normalCount)})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              aria-pressed={filter === tab.key}
              className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold tabular-nums transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none ${
                filter === tab.key
                  ? "bg-[#38BDF8] text-[#0F172A] shadow-2xs"
                  : "text-[#475569] hover:bg-[#E0F2FE] hover:text-[#0F172A]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Parameter Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {filteredTests.map((test, idx) => {
          const styles = getStatusStyles(test.status);
          return (
            <Card
              key={`${test.testName}-${idx}`}
              className={`print-only-clean ${styles.card}`}
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <h4 className="text-base font-bold text-[#0F172A]">
                      {test.testNameBn}
                    </h4>
                    <p className="text-xs font-medium text-[#475569]">
                      {test.testName}
                    </p>
                  </div>

                  <Badge className={`shrink-0 gap-1 font-bold ${styles.badge}`}>
                    {test.status === "normal" ? (
                      <CheckCircle2 aria-hidden="true" className="size-3.5" />
                    ) : (
                      <AlertCircle aria-hidden="true" className="size-3.5" />
                    )}
                    <span>{test.statusBn}</span>
                  </Badge>
                </div>

                <div className="mt-4 flex items-baseline justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3">
                  <div>
                    <span className="block text-[11px] font-semibold text-[#475569]">
                      আপনার ফলাফল
                    </span>
                    <span
                      className={`mt-0.5 block text-2xl font-extrabold tabular-nums ${styles.value}`}
                    >
                      {test.patientValueRaw}{" "}
                      <span className="text-xs font-semibold text-[#475569]">
                        {test.unit}
                      </span>
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="block text-[11px] font-semibold text-[#475569]">
                      স্বাভাবিক সীমা
                    </span>
                    <span className="mt-0.5 block text-sm font-bold text-[#0F172A] tabular-nums">
                      {test.referenceRangeText}{" "}
                      <span className="text-xs font-normal text-[#475569]">
                        {test.unit}
                      </span>
                    </span>
                  </div>
                </div>

                <ReferenceRangeGauge test={test} />

                <p className="mt-3.5 text-xs leading-relaxed text-[#475569] sm:text-sm">
                  {test.plainBanglaExplanation}
                </p>

                {test.needsVerification && test.warningBn && (
                  <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-xs font-semibold text-amber-950">
                    <AlertTriangle
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-amber-700"
                    />
                    <span>{test.warningBn}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Permanent Clinical Disclaimer Footer */}
      <div className="rounded-2xl border border-[#BAE6FD] bg-[#E0F2FE]/60 px-5 py-3.5 text-center text-xs font-semibold text-[#0F172A]">
        {result.disclaimerBn}
      </div>
    </div>
  );
}
