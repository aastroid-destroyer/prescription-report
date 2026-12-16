"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, ShieldCheck, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { toBanglaDigits } from "@/lib/formatBn";

const PIPELINE_STEPS = [
  {
    title: "১. ছবি প্রস্তুত ও কম্প্রেশন",
    subtitle: "লো-ব্যান্ডউইথ অপ্টিমাইজড ফরম্যাটে পাঠানো হচ্ছে",
  },
  {
    title: "২. Gemini Vision স্ট্রাকচার্ড ডিকোডিং",
    subtitle: "ওষুধের নাম, মাত্রা বা ল্যাব মান পড়া হচ্ছে",
  },
  {
    title: "৩. ক্লিনিক্যাল সেফটি ও কনফিডেন্স গার্ডরেল",
    subtitle: "অস্পষ্ট লেখা ও অস্বাভাবিক মান যাচাই চলছে",
  },
  {
    title: "৪. সহজ বাংলা শিডিউল ও ভয়েস প্রস্তুতি",
    subtitle: "সকাল-দুপুর-রাত কার্ড তৈরি হচ্ছে",
  },
];

interface ProcessingStepperProps {
  mode: "prescription" | "lab_report";
  onCancel?: () => void;
}

export function ProcessingStepper({ mode, onCancel }: ProcessingStepperProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    const stepTimer = window.setInterval(() => {
      setActiveIndex((prev) => (prev < 3 ? prev + 1 : prev));
    }, 1000);
    const secTimer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(stepTimer);
      window.clearInterval(secTimer);
    };
  }, []);

  const progressPercent = ((activeIndex + 1) / PIPELINE_STEPS.length) * 100;

  return (
    <Card
      aria-live="polite"
      aria-busy="true"
      className="animate-fade-up border-[#BAE6FD] bg-white shadow-sm"
    >
      {/* Top Sky Blue Progress Track */}
      <div className="h-1.5 w-full bg-[#E0F2FE]">
        <div
          className="h-full bg-[#38BDF8] transition-all duration-500 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <CardContent className="p-6 sm:p-7">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="flex size-12 items-center justify-center rounded-xl border border-[#BAE6FD] bg-[#E0F2FE] text-[#0284C7]">
              <Sparkles aria-hidden="true" className="size-5 animate-pulse" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F172A] sm:text-lg">
                {mode === "prescription"
                  ? "প্রেসক্রিপশন বিশ্লেষণ করা হচ্ছে..."
                  : "ল্যাব রিপোর্ট বিশ্লেষণ করা হচ্ছে..."}
              </h3>
              <p className="text-xs text-[#475569] tabular-nums sm:text-sm">
                ৪-ধাপের সেফটি পাইপলাইন সক্রিয় • সময়: {toBanglaDigits(elapsedSec)} সেকেন্ড
              </p>
            </div>
          </div>

          {onCancel && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={onCancel}
              className="h-10 gap-1.5 rounded-xl px-4 text-xs font-bold"
            >
              <X aria-hidden="true" className="size-3.5" />
              <span>বাতিল করুন</span>
            </Button>
          )}
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          {PIPELINE_STEPS.map((step, idx) => {
            const done = idx < activeIndex;
            const current = idx === activeIndex;
            return (
              <div
                key={step.title}
                className={`flex items-start gap-3 rounded-xl border p-4 transition-colors ${
                  current
                    ? "border-[#38BDF8] bg-[#E0F2FE]/55"
                    : done
                      ? "border-emerald-200 bg-emerald-50/50"
                      : "border-[#E2E8F0] bg-[#F8FAFC] opacity-75"
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {done ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="size-5 text-emerald-600"
                    />
                  ) : current ? (
                    <Loader2
                      aria-hidden="true"
                      className="size-5 animate-spin text-[#0284C7]"
                    />
                  ) : (
                    <ShieldCheck
                      aria-hidden="true"
                      className="size-5 text-[#94A3B8]"
                    />
                  )}
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">{step.title}</p>
                  <p className="mt-0.5 text-xs text-[#475569]">{step.subtitle}</p>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
