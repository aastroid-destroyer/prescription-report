"use client";

import { Check, Eye, Hand, ScanEye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ScreeningSite } from "@/types/hematoscan";

interface SiteSelectorProps {
  value: ScreeningSite;
  onChange: (site: ScreeningSite) => void;
}

const SITE_OPTIONS: Array<{
  id: ScreeningSite;
  titleBn: string;
  subtitleEn: string;
  targetBn: string;
  howToBn: string;
  metricBadge: string;
  Icon: typeof Eye;
}> = [
  {
    id: "conjunctiva",
    titleBn: "চোখের নিচের পাতা",
    subtitleEn: "Palpebral Conjunctiva",
    targetBn: "রক্তস্বল্পতা (Anemia)",
    howToBn: "পরিষ্কার আঙুলে নিচের পাতা আলতো টেনে লালচে ভেতরের অংশ দেখান।",
    metricBadge: "a* লালচে সূচক",
    Icon: ScanEye,
  },
  {
    id: "nailbed",
    titleBn: "হাতের নখের গোড়া",
    subtitleEn: "Fingernail Bed",
    targetBn: "রক্তস্বল্পতা (Anemia)",
    howToBn: "সাদা কাগজের পাশে হাতের আঙুল রাখুন (নেইলপলিশ ছাড়া, চাপ না দিয়ে)।",
    metricBadge: "a* লালচে সূচক",
    Icon: Hand,
  },
  {
    id: "sclera",
    titleBn: "চোখের সাদা অংশ",
    subtitleEn: "Sclera (White of Eye)",
    targetBn: "জন্ডিস (Jaundice)",
    howToBn: "উপরের দিকে তাকিয়ে চোখের নিচের সাদা অংশটি প্রাকৃতিক আলোতে দেখান।",
    metricBadge: "b* হলদে সূচক",
    Icon: Eye,
  },
];

export function SiteSelector({ value, onChange }: SiteSelectorProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Badge
            variant="secondary"
            className="border-[#BAE6FD] bg-[#E0F2FE] text-[11px] font-bold text-[#0F172A]"
          >
            ধাপ ১
          </Badge>
          <h3 className="text-sm font-extrabold text-[#0F172A] sm:text-base">
            কোন অংশটি স্ক্যান করবেন?
          </h3>
        </div>
        <span className="text-xs font-medium text-[#475569]">
          রক্তস্বল্পতা (Anemia) বা জন্ডিস (Jaundice) নির্বাচন করুন
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {SITE_OPTIONS.map((opt) => {
          const active = value === opt.id;
          const Icon = opt.Icon;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.id)}
              className={`group relative flex cursor-pointer flex-col items-start gap-2.5 rounded-2xl border-2 p-4 text-left transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none ${
                active
                  ? "border-[#38BDF8] bg-[#E0F2FE]/55 shadow-xs"
                  : "border-[#E2E8F0] bg-white hover:border-[#38BDF8] hover:bg-[#E0F2FE]/30"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div
                  className={`flex size-10 items-center justify-center rounded-xl transition-colors ${
                    active
                      ? "bg-[#38BDF8] text-[#0F172A]"
                      : "bg-[#E0F2FE] text-[#0284C7]"
                  }`}
                >
                  <Icon aria-hidden="true" className="size-5" />
                </div>
                <Badge
                  variant="outline"
                  className={`text-[11px] font-bold ${
                    active
                      ? "border-[#38BDF8] bg-white text-[#0F172A]"
                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#475569]"
                  }`}
                >
                  {opt.metricBadge}
                </Badge>
              </div>

              <div className="space-y-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-sm font-extrabold text-[#0F172A]">
                    {opt.titleBn}
                  </span>
                  {active && (
                    <span className="inline-flex size-4 items-center justify-center rounded-full bg-[#0284C7] text-white">
                      <Check aria-hidden="true" className="size-3" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-semibold text-[#0369A1]">
                  {opt.targetBn} • {opt.subtitleEn}
                </p>
              </div>

              <p className="text-xs leading-relaxed text-[#475569]">
                {opt.howToBn}
              </p>
            </button>
          );
        })}
      </div>
    </div>
  );
}
