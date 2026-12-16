"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Droplet,
  FileText,
  FlaskConical,
  History,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Header } from "@/components/Header";
import { HistoryPanel } from "@/components/HistoryPanel";
import { ImageUploader } from "@/components/ImageUploader";
import { LabReportView } from "@/components/LabReportView";
import { PrescriptionView } from "@/components/PrescriptionView";
import { ProcessingStepper } from "@/components/ProcessingStepper";
import { SafetyBanner } from "@/components/SafetyBanner";
import { HematoScanWorkspace } from "@/components/hematoscan/HematoScanWorkspace";
import {
  decodeLabReport,
  decodePrescription,
  deleteBackendHistory,
  fetchBackendHistory,
  fetchHealth,
  saveBackendHistory,
} from "@/lib/api";
import {
  DEMO_LAB_REPORT,
  DEMO_PRESCRIPTION_CLEAR,
  DEMO_PRESCRIPTION_ILLEGIBLE,
} from "@/lib/demoSamples";
import { toBanglaDigits } from "@/lib/formatBn";
import {
  deleteLocalHistory,
  loadLocalHistory,
  mergeHistories,
  saveLocalHistory,
} from "@/lib/storage";
import type {
  DecodedDocumentResult,
  HealthResponse,
  HistoryListItem,
  LabReportResult,
  PrescriptionResult,
} from "@/types/medical";

type ActiveTab =
  | "prescription"
  | "lab_report"
  | "hematoscan"
  | "history";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("prescription");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);

  const [largeTextMode, setLargeTextMode] = useState(false);

  const [isProcessingRx, setIsProcessingRx] = useState(false);
  const [isProcessingLab, setIsProcessingLab] = useState(false);

  const [rxResult, setRxResult] = useState<PrescriptionResult | null>(null);
  const [labResult, setLabResult] = useState<LabReportResult | null>(null);
  const [historyItems, setHistoryItems] = useState<HistoryListItem[]>([]);

  const rxAbortRef = useRef<AbortController | null>(null);
  const labAbortRef = useRef<AbortController | null>(null);

  const refreshHealth = useCallback(async () => {
    setCheckingHealth(true);
    const data = await fetchHealth();
    setHealth(data);
    setCheckingHealth(false);
  }, []);

  const refreshHistory = useCallback(async () => {
    const localItems = loadLocalHistory();
    setHistoryItems(localItems);
    const backendItems = await fetchBackendHistory();
    if (backendItems.length > 0) {
      setHistoryItems(mergeHistories(backendItems, localItems));
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refreshHealth();
      void refreshHistory();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refreshHealth, refreshHistory]);

  const persistResult = async (record: DecodedDocumentResult) => {
    saveLocalHistory(record);
    await saveBackendHistory(record);
    await refreshHistory();
  };

  const handleAnalyzePrescription = async (file: File) => {
    rxAbortRef.current?.abort();
    const controller = new AbortController();
    rxAbortRef.current = controller;

    setIsProcessingRx(true);
    try {
      const result = await decodePrescription(file, true, controller.signal);
      setRxResult(result);
      saveLocalHistory(result);
      await refreshHistory();
      toast.success("প্রেসক্রিপশন সফলভাবে ডিকোড হয়েছে!");
    } catch (err) {
      if (err instanceof Error && err.name === "UserCancelledError") {
        toast.info("প্রেসক্রিপশন বিশ্লেষণ বাতিল করা হয়েছে।");
      } else {
        toast.error(
          err instanceof Error
            ? err.message
            : "প্রেসক্রিপশন বিশ্লেষণ করা যায়নি। আবার চেষ্টা করুন।"
        );
      }
    } finally {
      if (rxAbortRef.current === controller) {
        rxAbortRef.current = null;
      }
      setIsProcessingRx(false);
    }
  };

  const handleAnalyzeLabReport = async (file: File) => {
    labAbortRef.current?.abort();
    const controller = new AbortController();
    labAbortRef.current = controller;

    setIsProcessingLab(true);
    try {
      const result = await decodeLabReport(file, true, controller.signal);
      setLabResult(result);
      saveLocalHistory(result);
      await refreshHistory();
      toast.success("ল্যাব রিপোর্ট সফলভাবে বিশ্লেষণ হয়েছে!");
    } catch (err) {
      if (err instanceof Error && err.name === "UserCancelledError") {
        toast.info("ল্যাব রিপোর্ট বিশ্লেষণ বাতিল করা হয়েছে।");
      } else {
        toast.error(
          err instanceof Error
            ? err.message
            : "ল্যাব রিপোর্ট বিশ্লেষণ করা যায়নি। আবার চেষ্টা করুন।"
        );
      }
    } finally {
      if (labAbortRef.current === controller) {
        labAbortRef.current = null;
      }
      setIsProcessingLab(false);
    }
  };

  const handleLoadDemo = async (
    demoKey: "rx_clear" | "rx_illegible" | "lab_report"
  ) => {
    const timestamp = new Date().toISOString();
    if (demoKey === "rx_clear") {
      const sample: PrescriptionResult = {
        ...DEMO_PRESCRIPTION_CLEAR,
        id: `demo-rx-clear-${Date.now()}`,
        createdAt: timestamp,
      };
      setRxResult(sample);
      await persistResult(sample);
      toast.success("স্যাম্পল প্রেসক্রিপশন লোড করা হয়েছে।");
      return;
    }

    if (demoKey === "rx_illegible") {
      const sample: PrescriptionResult = {
        ...DEMO_PRESCRIPTION_ILLEGIBLE,
        id: `demo-rx-illegible-${Date.now()}`,
        createdAt: timestamp,
      };
      setRxResult(sample);
      await persistResult(sample);
      toast.warning("অস্পষ্ট হাতের লেখার সেফটি ওয়ার্নিং ডেমো লোড হয়েছে।");
      return;
    }

    const sample: LabReportResult = {
      ...DEMO_LAB_REPORT,
      id: `demo-lab-${Date.now()}`,
      createdAt: timestamp,
    };
    setLabResult(sample);
    await persistResult(sample);
    toast.success("স্যাম্পল Blood Sugar + CBC রিপোর্ট লোড করা হয়েছে।");
  };

  const handleSelectHistory = (record: DecodedDocumentResult) => {
    if (record.documentType === "prescription") {
      setRxResult(record);
      setActiveTab("prescription");
    } else {
      setLabResult(record);
      setActiveTab("lab_report");
    }
    toast.success("সংরক্ষিত ডকুমেন্ট লোড করা হয়েছে।");
  };

  const handleDeleteHistory = async (id: string) => {
    deleteLocalHistory(id);
    await deleteBackendHistory(id);
    setHistoryItems((prev) => prev.filter((item) => item.id !== id));
    toast.success("রেকর্ডটি তালিকা থেকে মুছে ফেলা হয়েছে।");
  };

  return (
    <div
      className={`flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A] ${
        largeTextMode ? "large-text-mode" : ""
      }`}
    >
      <Header
        health={health}
        checkingHealth={checkingHealth}
        onRefreshHealth={() => void refreshHealth()}
        largeTextMode={largeTextMode}
        onLargeTextModeChange={setLargeTextMode}
      />

      <main
        id="main-content"
        className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8"
      >
        {/* Permanent Clinical Safety Notice */}
        <SafetyBanner />

        {/* Navigation Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as ActiveTab)}
          className="space-y-6"
        >
          <TabsList className="no-print grid w-full grid-cols-2 gap-1.5 rounded-2xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] lg:grid-cols-4">
            <TabsTrigger
              value="prescription"
              className="h-11 rounded-xl px-2.5 text-xs sm:text-sm"
            >
              <FileText
                aria-hidden="true"
                className={`size-4 shrink-0 ${
                  activeTab === "prescription"
                    ? "text-[#0F172A]"
                    : "text-[#0284C7]"
                }`}
              />
              <span className="truncate">প্রেসক্রিপশন ডিকোডার</span>
            </TabsTrigger>

            <TabsTrigger
              value="lab_report"
              className="h-11 rounded-xl px-2.5 text-xs sm:text-sm"
            >
              <FlaskConical
                aria-hidden="true"
                className={`size-4 shrink-0 ${
                  activeTab === "lab_report"
                    ? "text-[#0F172A]"
                    : "text-[#0284C7]"
                }`}
              />
              <span className="truncate">ল্যাব রিপোর্ট বিশ্লেষক</span>
            </TabsTrigger>

            <TabsTrigger
              value="hematoscan"
              className="h-11 rounded-xl px-2.5 text-xs sm:text-sm"
            >
              <Droplet
                aria-hidden="true"
                className={`size-4 shrink-0 ${
                  activeTab === "hematoscan"
                    ? "text-[#0F172A]"
                    : "text-[#0284C7]"
                }`}
              />
              <span className="truncate">হেমাটোস্ক্যান</span>
            </TabsTrigger>

            <TabsTrigger
              value="history"
              className="h-11 rounded-xl px-2.5 text-xs sm:text-sm"
            >
              <History
                aria-hidden="true"
                className={`size-4 shrink-0 ${
                  activeTab === "history"
                    ? "text-[#0F172A]"
                    : "text-[#0284C7]"
                }`}
              />
              <span className="truncate">সংরক্ষিত তালিকা</span>
              {historyItems.length > 0 && (
                <Badge
                  variant="secondary"
                  className={`ml-0.5 inline-flex min-h-5 px-1.5 py-0 text-[11px] font-bold tabular-nums ${
                    activeTab === "history"
                      ? "border-white/70 bg-white text-[#0F172A]"
                      : "border-[#BAE6FD] bg-[#E0F2FE] text-[#0F172A]"
                  }`}
                >
                  {toBanglaDigits(historyItems.length)}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Tab 1: Prescription Decoder */}
          <TabsContent value="prescription" className="space-y-6">
            {isProcessingRx ? (
              <ProcessingStepper
                mode="prescription"
                onCancel={() => rxAbortRef.current?.abort()}
              />
            ) : rxResult ? (
              <PrescriptionView
                result={rxResult}
                onReset={() => setRxResult(null)}
              />
            ) : (
              <ImageUploader
                mode="prescription"
                isProcessing={isProcessingRx}
                onAnalyze={(file) => void handleAnalyzePrescription(file)}
                onLoadDemo={(key) => void handleLoadDemo(key)}
              />
            )}
          </TabsContent>

          {/* Tab 2: Diagnostic Lab Report Analyzer */}
          <TabsContent value="lab_report" className="space-y-6">
            {isProcessingLab ? (
              <ProcessingStepper
                mode="lab_report"
                onCancel={() => labAbortRef.current?.abort()}
              />
            ) : labResult ? (
              <LabReportView
                result={labResult}
                onReset={() => setLabResult(null)}
              />
            ) : (
              <ImageUploader
                mode="lab_report"
                isProcessing={isProcessingLab}
                onAnalyze={(file) => void handleAnalyzeLabReport(file)}
                onLoadDemo={(key) => void handleLoadDemo(key)}
              />
            )}
          </TabsContent>

          {/* Tab 3: HematoScan BD Anemia & Jaundice Screening */}
          <TabsContent value="hematoscan" className="space-y-6">
            <HematoScanWorkspace />
          </TabsContent>

          {/* Tab 4: Saved History */}
          <TabsContent value="history">
            <HistoryPanel
              items={historyItems}
              onSelect={handleSelectHistory}
              onDelete={(id) => void handleDeleteHistory(id)}
            />
          </TabsContent>
        </Tabs>
      </main>

    </div>
  );
}
