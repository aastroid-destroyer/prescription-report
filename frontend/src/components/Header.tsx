"use client";

import {
  ALargeSmall,
  BookOpen,
  Lock,
  PhoneCall,
  RefreshCw,
  Siren,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { HealthResponse } from "@/types/medical";

interface HeaderProps {
  health: HealthResponse | null;
  checkingHealth: boolean;
  onRefreshHealth: () => void;
  largeTextMode: boolean;
  onLargeTextModeChange: (next: boolean) => void;
}

export function Header({
  health,
  checkingHealth,
  onRefreshHealth,
  largeTextMode,
  onLargeTextModeChange,
}: HeaderProps) {
  const backendOnline = Boolean(health && health.status === "ok");
  const geminiReady = Boolean(health?.gemini.configured);

  const serviceStatus =
    backendOnline && geminiReady
      ? {
          label: "স্ক্যানার প্রস্তুত",
          dotClass: "bg-emerald-500",
          pillClass:
            "border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-300 hover:bg-emerald-100/75",
          tooltip:
            "লাইভ স্ক্যানার ও বাংলা ভয়েস সচল আছে • পুনরায় যাচাই করতে ক্লিক করুন",
        }
      : backendOnline
        ? {
            label: "ডেমো মোড",
            dotClass: "bg-amber-500",
            pillClass:
              "border-amber-200 bg-amber-50 text-amber-950 hover:border-amber-300 hover:bg-amber-100/75",
            tooltip:
              "স্যাম্পল ডেমো চালু আছে • লাইভ স্ক্যানের জন্য সার্ভারে AI কী প্রয়োজন",
          }
        : {
            label: "অফলাইন",
            dotClass: "bg-[#DC2626]",
            pillClass:
              "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:border-[#FCA5A5] hover:bg-[#FEE2E2]",
            tooltip:
              "সার্ভারের সাথে সংযোগ নেই — পুনরায় চেষ্টা করতে ক্লিক করুন অথবা ডেমো ব্যবহার করুন",
          };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
      <div aria-hidden="true" className="h-[3px] w-full bg-[#38BDF8]" />
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        {/* Brand Emblem & Title */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#0284C7] text-white shadow-xs ring-1 ring-[#0284C7]/20">
              <svg
                viewBox="0 0 28 28"
                className="size-6"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M6 7h6.5a4.5 4.5 0 0 1 0 9H6V7Z"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d="M6 16v6M11 16l5.5 6M22 14l-5.5 8"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
                <circle cx="21" cy="7.5" r="2.6" fill="#38BDF8" />
              </svg>
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 size-3 rounded-full border-2 border-white bg-[#DC2626]"
              />
            </div>

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-extrabold tracking-tight text-[#0F172A] sm:text-xl">
                  RxBangla <span className="text-[#0284C7]">AI</span>
                </h1>
                <Badge
                  variant="secondary"
                  className="hidden border-[#BAE6FD] bg-[#E0F2FE] text-[11px] font-bold text-[#0F172A] sm:inline-flex"
                >
                  Clinical Suite
                </Badge>
              </div>
              <p className="text-xs font-medium text-[#475569] sm:text-sm">
                প্রেসক্রিপশন, ল্যাব রিপোর্ট ও হেমাটোস্ক্যান • বাংলা ভয়েস সহায়ক
              </p>
            </div>
          </div>
        </div>

        {/* Patient-Centered Utility Controls */}
        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
          {/* Live Service Readiness Pill (Click to refresh) */}
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  onClick={onRefreshHealth}
                  disabled={checkingHealth}
                  aria-label={`সেবার অবস্থা: ${serviceStatus.label}। পুনরায় যাচাই করতে ক্লিক করুন`}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none disabled:opacity-70 ${serviceStatus.pillClass}`}
                />
              }
            >
              {checkingHealth ? (
                <RefreshCw
                  aria-hidden="true"
                  className="size-3.5 animate-spin text-[#0284C7]"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={`size-2 rounded-full ${serviceStatus.dotClass}`}
                />
              )}
              <span>{checkingHealth ? "যাচাই হচ্ছে..." : serviceStatus.label}</span>
            </TooltipTrigger>
            <TooltipContent>{serviceStatus.tooltip}</TooltipContent>
          </Tooltip>

          {/* Bangladesh Emergency Health Helpline & Quick Guide Dialog */}
          <Dialog>
            <DialogTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 gap-1.5 rounded-xl border-[#BAE6FD] bg-[#E0F2FE]/60 px-3.5 text-xs font-bold text-[#0F172A] hover:border-[#38BDF8] hover:bg-[#E0F2FE]"
                />
              }
            >
              <PhoneCall
                aria-hidden="true"
                className="size-3.5 text-[#DC2626]"
              />
              <span>স্বাস্থ্য বাতায়ন</span>
              <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] font-extrabold text-[#0369A1] tabular-nums">
                ১৬২৬৩
              </span>
            </DialogTrigger>

            <DialogContent className="sm:max-w-md">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-lg font-extrabold text-[#0F172A]">
                  <PhoneCall
                    aria-hidden="true"
                    className="size-5 text-[#DC2626]"
                  />
                  <span>জরুরি স্বাস্থ্য হেল্পলাইন ও নির্দেশিকা</span>
                </DialogTitle>
                <DialogDescription>
                  জরুরি চিকিৎসা বা নিবন্ধিত চিকিৎসকের পরামর্শের জন্য বাংলাদেশের সরকারি ২৪ ঘণ্টা হেল্পলাইনে যোগাযোগ করুন।
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-3">
                {/* Shastho Batayon 16263 */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#BAE6FD] bg-[#E0F2FE]/45 p-3.5">
                  <div className="space-y-0.5">
                    <p className="text-sm font-extrabold text-[#0F172A]">
                      স্বাস্থ্য বাতায়ন{" "}
                      <span className="text-[#0369A1] tabular-nums">১৬২৬৩</span>
                    </p>
                    <p className="text-xs text-[#475569]">
                      ২৪ ঘণ্টা সরকারি চিকিৎসকের সরাসরি পরামর্শ
                    </p>
                  </div>
                  <a
                    href="tel:16263"
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#0284C7] px-3.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#0369A1] focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none"
                  >
                    <PhoneCall aria-hidden="true" className="size-3.5" />
                    <span>কল করুন</span>
                  </a>
                </div>

                {/* National Emergency 999 */}
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3.5">
                  <div className="space-y-0.5">
                    <p className="text-sm font-extrabold text-[#991B1B]">
                      জাতীয় জরুরি সেবা{" "}
                      <span className="tabular-nums">৯৯৯</span>
                    </p>
                    <p className="text-xs text-[#7F1D1D]">
                      জরুরি অ্যাম্বুলেন্স ও তাৎক্ষণিক সহায়তা
                    </p>
                  </div>
                  <a
                    href="tel:999"
                    className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#DC2626] px-3.5 text-xs font-bold text-white shadow-xs transition-colors hover:bg-[#B91C1C] focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:outline-none"
                  >
                    <Siren aria-hidden="true" className="size-3.5" />
                    <span>জরুরি কল</span>
                  </a>
                </div>

                {/* 3-Step Quick Guide */}
                <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
                    <BookOpen
                      aria-hidden="true"
                      className="size-4 text-[#0284C7]"
                    />
                    <span>কীভাবে ব্যবহার করবেন</span>
                  </div>
                  <ol className="list-decimal space-y-1 pl-4 text-xs leading-relaxed text-[#475569]">
                    <li>
                      প্রেসক্রিপশন, ল্যাব রিপোর্ট বা হেমাটোস্ক্যানের পরিষ্কার ছবি তুলুন।
                    </li>
                    <li>
                      সহজ বাংলায় সকাল-দুপুর-রাতের রুটিন ও রিপোর্টের অর্থ দেখে নিন।
                    </li>
                    <li>
                      &ldquo;শুনুন&rdquo; বাটনে বাংলা ভয়েস গাইড শুনুন বা প্রিন্ট করে রাখুন।
                    </li>
                  </ol>
                </div>

                {/* Privacy Note */}
                <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-xs text-[#475569]">
                  <Lock
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-[#0284C7]"
                  />
                  <span>
                    সংরক্ষিত তালিকা আপনার ডিভাইসেই থাকে এবং আপনার কোনো ব্যক্তিগত অ্যাকাউন্ট তথ্য নেওয়া হয় না।
                  </span>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          {/* Large Text Accessibility Toggle */}
          <Button
            type="button"
            variant={largeTextMode ? "sky" : "outline"}
            size="sm"
            onClick={() => onLargeTextModeChange(!largeTextMode)}
            className={`h-10 gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
              largeTextMode
                ? "border-[#38BDF8] bg-[#38BDF8] text-[#0F172A] hover:bg-[#7DD3FC]"
                : "border-[#E2E8F0] bg-white text-[#0F172A] hover:border-[#38BDF8] hover:bg-[#E0F2FE]"
            }`}
            aria-pressed={largeTextMode}
          >
            <ALargeSmall aria-hidden="true" className="size-4 text-[#0284C7]" />
            <span>বড় লেখা</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
