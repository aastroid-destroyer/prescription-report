"use client";

import {
  AlertOctagon,
  Building2,
  HeartPulse,
  PhoneCall,
  Salad,
  TestTube2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { HematoScanResult } from "@/types/hematoscan";

interface GuidanceCardsProps {
  guidance: HematoScanResult["guidance"];
  overallTier: HematoScanResult["overallTier"];
}

export function GuidanceCards({ guidance, overallTier }: GuidanceCardsProps) {
  const { cards, referral } = guidance;

  const referralCardClass =
    overallTier === "RED"
      ? "border-[#FECACA] border-l-4 border-l-[#DC2626] bg-[#FEF2F2]/60"
      : overallTier === "YELLOW"
        ? "border-amber-300 border-l-4 border-l-amber-500 bg-amber-50/70"
        : "border-emerald-200 border-l-4 border-l-emerald-600 bg-emerald-50/50";

  const referralIconClass =
    overallTier === "RED"
      ? "bg-[#DC2626] text-white"
      : overallTier === "YELLOW"
        ? "bg-[#B45309] text-white"
        : "bg-[#047857] text-white";

  return (
    <div className="space-y-5">
      {/* Referral & Confirmatory Blood Test Card */}
      <Card className={referralCardClass}>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex size-11 shrink-0 items-center justify-center rounded-xl ${referralIconClass}`}
            >
              <Building2 aria-hidden="true" className="size-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
                {referral.levelBn}
              </h4>
              <p className="text-xs leading-relaxed text-[#475569] sm:text-sm">
                {referral.actionBn}
              </p>
            </div>
          </div>

          {referral.testsBn.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <TestTube2
                  aria-hidden="true"
                  className="size-3.5 text-[#0284C7]"
                />
                নিশ্চিত হতে প্রস্তাবিত ল্যাব টেস্ট:
              </span>
              {referral.testsBn.map((testName) => (
                <Badge
                  key={testName}
                  variant="outline"
                  className="border-[#E2E8F0] bg-white text-xs font-bold text-[#0F172A]"
                >
                  {testName}
                </Badge>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-2.5 border-t border-[#E2E8F0] pt-3.5">
            {referral.helplines.map((h) => (
              <a
                key={h.number}
                href={`tel:${h.number}`}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-bold text-[#0F172A] shadow-2xs transition-colors hover:border-[#38BDF8] hover:bg-[#E0F2FE]/60 focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none"
              >
                <PhoneCall
                  aria-hidden="true"
                  className="size-3.5 text-[#0284C7]"
                />
                <span>
                  {h.labelBn}: <strong className="tabular-nums">{h.number}</strong>
                </span>
              </a>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Curated Bangladeshi Diet & Care Cards */}
      {cards.length > 0 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {cards.map((card) => {
            const Icon =
              card.tone === "diet"
                ? Salad
                : card.tone === "warning"
                  ? AlertOctagon
                  : HeartPulse;
            const toneStyle =
              card.tone === "warning"
                ? "border-[#E2E8F0] border-l-4 border-l-[#DC2626] bg-white"
                : card.tone === "diet"
                  ? "border-[#E2E8F0] border-l-4 border-l-[#38BDF8] bg-white"
                  : "border-[#E2E8F0] bg-white";
            const iconBg =
              card.tone === "warning"
                ? "border-[#FECACA] bg-[#FEF2F2] text-[#DC2626]"
                : card.tone === "diet"
                  ? "border-[#BAE6FD] bg-[#E0F2FE] text-[#0284C7]"
                  : "border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A]";

            return (
              <Card key={card.id} className={toneStyle}>
                <CardContent className="space-y-3 p-5">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex size-9 shrink-0 items-center justify-center rounded-xl border ${iconBg}`}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </div>
                    <h5 className="text-sm font-extrabold text-[#0F172A]">
                      {card.titleBn}
                    </h5>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {card.itemsBn.map((item) => (
                      <Badge
                        key={item}
                        variant="outline"
                        className="rounded-lg border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0F172A]"
                      >
                        {item}
                      </Badge>
                    ))}
                  </div>

                  <p className="text-xs leading-relaxed text-[#475569]">
                    {card.tipBn}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
