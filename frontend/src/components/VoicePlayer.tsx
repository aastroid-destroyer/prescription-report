"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play, Square, Volume2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchBanglaAudioBlob } from "@/lib/api";
import {
  getBanglaVoiceInfo,
  pauseBanglaSpeech,
  resumeBanglaSpeech,
  speakBanglaText,
  stopBanglaSpeech,
} from "@/lib/tts";

interface VoicePlayerProps {
  text: string;
  label?: string;
}

export function VoicePlayer({
  text,
  label = "শুনুন (বাংলা ভয়েস গাইড)",
}: VoicePlayerProps) {
  const [status, setStatus] = useState<
    "idle" | "loading" | "playing" | "paused"
  >("idle");
  const [prevText, setPrevText] = useState(text);
  const [rate, setRate] = useState<number>(1.0);
  const [modeUsed, setModeUsed] = useState<"audio" | "speech">("audio");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const cachedAudioRef = useRef<{ text: string; url: string } | null>(null);

  if (text !== prevText) {
    setPrevText(text);
    setStatus("idle");
  }

  const cleanupAudioElement = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current = null;
    }
    stopBanglaSpeech();
  };

  useEffect(() => {
    cleanupAudioElement();

    if (cachedAudioRef.current && cachedAudioRef.current.text !== text) {
      URL.revokeObjectURL(cachedAudioRef.current.url);
      cachedAudioRef.current = null;
    }
  }, [text]);

  useEffect(() => {
    return () => {
      cleanupAudioElement();
      if (cachedAudioRef.current) {
        URL.revokeObjectURL(cachedAudioRef.current.url);
        cachedAudioRef.current = null;
      }
    };
  }, []);

  const handleRateChange = (nextRate: number) => {
    setRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const playFromUrl = async (url: string, playbackRate: number) => {
    cleanupAudioElement();
    const audio = new Audio(url);
    audio.playbackRate = playbackRate;
    audioRef.current = audio;
    setModeUsed("audio");

    audio.onended = () => {
      setStatus("idle");
    };
    audio.onerror = () => {
      setStatus("idle");
      toast.error("বাংলা অডিও প্লে করতে সমস্যা হয়েছে।");
    };

    await audio.play();
    setStatus("playing");
  };

  const handlePlayOrResume = async () => {
    if (status === "paused") {
      if (modeUsed === "audio" && audioRef.current) {
        await audioRef.current.play();
        setStatus("playing");
      } else {
        resumeBanglaSpeech();
        setStatus("playing");
      }
      return;
    }

    if (!text.trim()) {
      toast.error("শোনার জন্য কোনো বাংলা টেক্সট পাওয়া যায়নি।");
      return;
    }

    if (cachedAudioRef.current && cachedAudioRef.current.text === text) {
      try {
        await playFromUrl(cachedAudioRef.current.url, rate);
        return;
      } catch {
        // Fall through to re-fetch if cached playback failed
      }
    }

    setStatus("loading");
    try {
      const blob = await fetchBanglaAudioBlob(text);
      const url = URL.createObjectURL(blob);
      if (cachedAudioRef.current) {
        URL.revokeObjectURL(cachedAudioRef.current.url);
      }
      cachedAudioRef.current = { text, url };
      await playFromUrl(url, rate);
    } catch (err) {
      const voiceInfo = getBanglaVoiceInfo();
      if (voiceInfo.supported && voiceInfo.hasBanglaVoice) {
        setModeUsed("speech");
        speakBanglaText(text, {
          rate,
          onStart: () => setStatus("playing"),
          onEnd: () => setStatus("idle"),
          onError: (msg) => {
            setStatus("idle");
            toast.error(msg);
          },
        });
        return;
      }

      setStatus("idle");
      toast.error(
        err instanceof Error
          ? err.message
          : "বাংলা অডিও চালু করতে ব্যাকএন্ড সার্ভার চালু থাকা প্রয়োজন।"
      );
    }
  };

  const handlePause = () => {
    if (modeUsed === "audio" && audioRef.current) {
      audioRef.current.pause();
    } else {
      pauseBanglaSpeech();
    }
    setStatus("paused");
  };

  const handleStop = () => {
    if (modeUsed === "audio" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    } else {
      stopBanglaSpeech();
    }
    setStatus("idle");
  };

  return (
    <div
      className={`no-print rounded-2xl border border-l-4 border-l-[#38BDF8] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors sm:p-5 ${
        status === "playing"
          ? "border-[#38BDF8] bg-[#E0F2FE]/30"
          : "border-[#E2E8F0] bg-white"
      }`}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#0284C7] text-white shadow-xs">
            <Volume2 aria-hidden="true" className="size-5" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-bold text-[#0F172A] sm:text-base">
                {label}
              </p>
              <Badge
                variant="secondary"
                className="border-[#BAE6FD] bg-[#E0F2FE] text-[11px] font-bold text-[#0F172A]"
              >
                bn-BD • বাংলা অডিও
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              স্বাভাবিক বাংলা কণ্ঠে নির্দেশনা শুনতে &ldquo;শুনুন&rdquo; বাটনে চাপ দিন
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Animated Equalizer Waveform when playing */}
          {status === "playing" && (
            <div
              className="mr-1 flex h-6 items-end gap-1 px-1"
              aria-hidden="true"
            >
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  className="animate-wave-bar w-1 rounded-full bg-[#0284C7]"
                  style={{
                    height: `${12 + ((bar * 7) % 12)}px`,
                    animationDelay: `${bar * 120}ms`,
                  }}
                />
              ))}
            </div>
          )}

          {/* Speed selector */}
          <div
            role="group"
            aria-label="অডিওর গতি"
            className="flex items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 text-xs"
          >
            <button
              type="button"
              onClick={() => handleRateChange(0.85)}
              aria-pressed={rate < 0.95}
              className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none ${
                rate < 0.95
                  ? "bg-[#38BDF8] text-[#0F172A] shadow-2xs"
                  : "text-[#475569] hover:bg-[#E0F2FE] hover:text-[#0F172A]"
              }`}
            >
              ধীরে
            </button>
            <button
              type="button"
              onClick={() => handleRateChange(1.0)}
              aria-pressed={rate >= 0.95}
              className={`cursor-pointer rounded-lg px-3 py-1.5 font-bold transition-colors focus-visible:ring-2 focus-visible:ring-[#0284C7] focus-visible:outline-none ${
                rate >= 0.95
                  ? "bg-[#38BDF8] text-[#0F172A] shadow-2xs"
                  : "text-[#475569] hover:bg-[#E0F2FE] hover:text-[#0F172A]"
              }`}
            >
              স্বাভাবিক
            </button>
          </div>

          {status === "loading" ? (
            <Button
              type="button"
              disabled
              className="h-11 gap-2 rounded-xl bg-[#DC2626] px-5 text-sm font-bold text-white shadow-xs"
            >
              <Loader2 aria-hidden="true" className="size-4 animate-spin" />
              <span>প্রস্তুত হচ্ছে...</span>
            </Button>
          ) : status !== "playing" ? (
            <Button
              type="button"
              onClick={() => void handlePlayOrResume()}
              disabled={!text.trim()}
              className="h-11 gap-2 rounded-xl bg-[#DC2626] px-5 text-sm font-bold text-white shadow-xs hover:bg-[#B91C1C]"
            >
              <Play aria-hidden="true" className="size-4 fill-current" />
              <span>{status === "paused" ? "চালু করুন" : "শুনুন"}</span>
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              onClick={handlePause}
              className="h-11 gap-2 rounded-xl border-[#38BDF8] bg-[#E0F2FE] px-4 text-sm font-bold text-[#0F172A] hover:bg-[#BAE6FD]"
            >
              <Pause aria-hidden="true" className="size-4 text-[#0284C7]" />
              <span>বিরতি</span>
            </Button>
          )}

          {(status === "playing" || status === "paused") && (
            <Button
              type="button"
              variant="destructive"
              size="icon-lg"
              onClick={handleStop}
              className="size-11 rounded-xl"
              aria-label="অডিও বন্ধ করুন"
            >
              <Square aria-hidden="true" className="size-4 fill-current" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
