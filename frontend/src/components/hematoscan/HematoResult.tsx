"use client";

import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Info,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { VoicePlayer } from "@/components/VoicePlayer";
import { CalibrationCompare } from "@/components/hematoscan/CalibrationCompare";
import { GuidanceCards } from "@/components/hematoscan/GuidanceCards";
import { LabGauge } from "@/components/hematoscan/LabGauge";
import { formatDateBn } from "@/lib/formatBn";
import type {
  HematoScanResult,
  ProcessedCapture,
  RiskLevel,
} from "@/types/hematoscan";

interface HematoResultProps {
  result: HematoScanResult;
  capture: ProcessedCapture | null;
  onReset: () => void;
  onAdjustBoxes: () => void;
}

function getTierTheme(tier: RiskLevel) {
  switch (tier) {
    case "RED":
      return {
        border: "border-[#FECACA]",
        headerBg: "bg-[#DC2626]",
        pillText: "উচ্চ ঝুঁকি — জরুরি রেফারাল (RED)",
        Icon: ShieldAlert,
      };
    case "YELLOW":
      return {
        border: "border-amber-300",
        headerBg: "bg-[#B45309]",
        pillText: "সতর্কতা — হালকা/মাঝারি (YELLOW)",
        Icon: AlertTriangle,
      };
    case "GREEN":
      return {
        border: "border-emerald-300",
        headerBg: "bg-[#047857]",
        pillText: "স্বাভাবিক — প্রাথমিক ঝুঁকি কম (GREEN)",
        Icon: CheckCircle2,
      };
  }
}

export function HematoResult({
  result,
  capture,
  onReset,
  onAdjustBoxes,
}: HematoResultProps) {
  if (result.needsRetake) {
    return (
      <div className="animate-fade-up space-y-5">
        <Card className="border-2 border-amber-400 bg-amber-50/85">
          <CardContent className="space-y-4 p-5 sm:p-6">
            <div className="flex items-start gap-3.5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#B45309] text-white">
                <Camera aria-hidden="true" className="size-6" />
              </div>
              <div className="space-y-1.5">
                <Badge
                  variant="outline"
                  className="border-amber-400 bg-white text-[11px] font-bold text-amber-950"
                >
                  Quality Gate — পুনরায় ছবি প্রয়োজন
                </Badge>
                <h3 className="text-lg font-bold text-amber-950">
                  {result.riskLabelBn}
                </h3>
                <ul className="list-disc space-y-1 pl-4 text-sm text-amber-950">
                  {result.retakeReasonsBn.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <Button
                type="button"
                onClick={onAdjustBoxes}
                className="h-11 gap-2 rounded-xl bg-[#DC2626] px-5 text-sm font-bold text-white hover:bg-[#B91C1C]"
              >
                <Camera aria-hidden="true" className="size-4" />
                <span>বক্স ঠিক করে আবার যাচাই করুন</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onReset}
                className="h-11 gap-2 rounded-xl border-amber-400 bg-white px-5 text-sm font-bold text-amber-950 hover:bg-amber-100"
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                <span>নতুন ছবি তুলুন</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        <VoicePlayer
          text={result.voiceSummaryBn}
          label="বাংলায় নির্দেশনা শুনুন (Listen in Bangla)"
        />
      </div>
    );
  }

  const theme = getTierTheme(result.overallTier);
  const RiskIcon = theme.Icon;

  const providerBadge =
    result.aiProviderUsed === "gemini"
      ? `Gemini Vision (${result.aiModelUsed || "cloud"})`
      : "যাচাইকৃত রং-পরিমাপ রুল (অফলাইন)";

  return (
    <div className="animate-fade-up space-y-6">
      {/* Traffic-Light Hero Card */}
      <Card className={`border-2 bg-white shadow-sm ${theme.border}`}>
        <div className={`px-5 py-5 text-white sm:px-6 ${theme.headerBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3.5">
            <div className="flex items-center gap-3.5">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white/15">
                <RiskIcon aria-hidden="true" className="size-7" />
              </div>
              <div>
                <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold tracking-wide">
                  {theme.pillText}
                </span>
                <h3 className="mt-1 text-lg font-extrabold sm:text-xl">
                  {result.riskLabelBn}
                </h3>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={onReset}
              className="h-10 gap-1.5 rounded-xl border-white bg-white px-4 text-xs font-bold text-[#0F172A] hover:border-[#E0F2FE] hover:bg-[#E0F2FE] focus-visible:ring-white focus-visible:ring-offset-transparent"
            >
              <RotateCcw aria-hidden="true" className="size-3.5" />
              <span>নতুন স্ক্রিনিং</span>
            </Button>
          </div>
        </div>

        <CardContent className="space-y-4 p-5 sm:p-6">
          {/* Metadata pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge
              variant="secondary"
              className="gap-1 border-[#BAE6FD] bg-[#E0F2FE] font-bold text-[#0F172A]"
            >
              <Sparkles
                aria-hidden="true"
                className="size-3 text-[#0284C7]"
              />
              {providerBadge}
            </Badge>
            {result.lowConfidence && (
              <Badge
                variant="outline"
                className="border-amber-300 bg-amber-50 font-bold text-amber-950"
              >
                নিম্ন আস্থা (সাদা কাগজ ছাড়া)
              </Badge>
            )}
            <span className="ml-auto text-[11px] font-medium text-[#475569]">
              {formatDateBn(result.screenedAt)}
            </span>
          </div>

          {/* Deterministic Clinical Reasons */}
          {result.reasonsBn.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs font-bold text-[#0F172A]">
                বিশ্লেষণের মূল কারণসমূহ:
              </p>
              <ul className="list-disc space-y-1 pl-4 text-sm leading-relaxed text-[#0F172A]">
                {result.reasonsBn.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Bounded AI Narrative */}
          {result.aiNarrativeBn && (
            <div className="rounded-2xl border border-[#BAE6FD] bg-[#E0F2FE]/55 p-4 text-sm leading-relaxed text-[#0F172A]">
              <p className="mb-1 text-xs font-extrabold text-[#0369A1]">
                AI ভিশন সারসংক্ষেপ:
              </p>
              <p>{result.aiNarrativeBn}</p>
            </div>
          )}

          {result.aiStatusNoteBn && (
            <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#475569]">
              <Info
                aria-hidden="true"
                className="mt-0.5 size-3.5 shrink-0 text-[#0284C7]"
              />
              <span>{result.aiStatusNoteBn}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* One-Tap Bangla Voice Playback */}
      <VoicePlayer
        text={result.voiceSummaryBn}
        label="বাংলায় ফলাফল ও পরামর্শ শুনুন (bn-BD Voice)"
      />

      {/* Side-by-Side Before/After Calibration + CIELAB Gauges */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {capture && <CalibrationCompare capture={capture} />}
        <div className="grid grid-cols-1 gap-4">
          {result.sites.map((site) => (
            <LabGauge key={site.site} site={site} />
          ))}
        </div>
      </div>

      {/* Localized Bangladeshi Nutrition & Referral Guidance */}
      <GuidanceCards
        guidance={result.guidance}
        overallTier={result.overallTier}
      />

      {/* Permanent Clinical Safety Disclaimer */}
      <Alert className="border-[#FECACA] bg-[#FEF2F2]/75 text-[#991B1B]">
        <Info aria-hidden="true" className="size-4 text-[#DC2626]" />
        <AlertTitle className="text-xs font-bold text-[#991B1B]">
          ক্লিনিক্যাল নিরাপত্তা বিজ্ঞপ্তি (Clinical Safety Notice)
        </AlertTitle>
        <AlertDescription className="mt-1 space-y-1 text-xs leading-relaxed text-[#991B1B]/90">
          <p>{result.disclaimerBn}</p>
          <p className="text-[11px] text-[#991B1B]/80">{result.disclaimerEn}</p>
        </AlertDescription>
      </Alert>
    </div>
  );
}
