"use client";

import { ShieldCheck } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface SafetyBannerProps {
  compact?: boolean;
}

export function SafetyBanner({ compact = false }: SafetyBannerProps) {
  return (
    <Alert className="print-only-clean flex items-start gap-3.5 rounded-2xl border border-[#E2E8F0] border-l-4 border-l-[#38BDF8] bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:px-5 sm:py-4">
      <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0284C7]">
        <ShieldCheck aria-hidden="true" className="size-5" />
      </div>
      <div className="min-w-0 flex-1 space-y-0.5">
        <AlertTitle className="text-sm font-bold text-[#0F172A] sm:text-[15px]">
          ক্লিনিক্যাল সুরক্ষা নির্দেশিকা (Clinical Safety Notice)
        </AlertTitle>
        <AlertDescription className="text-xs leading-relaxed text-[#475569] sm:text-sm">
          <span className="font-semibold text-[#0369A1]">
            এটি শুধুমাত্র প্রাথমিক তথ্য ও সচেতনতার সহায়ক; ডাক্তারের বিকল্প নয়।
          </span>{" "}
          {!compact && (
            <span>
              RxBangla AI কোনো রোগ নির্ণয় করে না বা নতুন ওষুধের পরামর্শ দেয় না। যেকোনো ওষুধ সেবন বা রিপোর্টের চূড়ান্ত সিদ্ধান্তের আগে নিবন্ধিত চিকিৎসক বা ফার্মাসিস্টের পরামর্শ নিন।
            </span>
          )}
        </AlertDescription>
      </div>
    </Alert>
  );
}
