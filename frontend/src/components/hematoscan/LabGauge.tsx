"use client";

import { Badge } from "@/components/ui/badge";
import { toBanglaDigits } from "@/lib/formatBn";
import type { SiteAssessment } from "@/types/hematoscan";

interface LabGaugeProps {
  site: SiteAssessment;
}

const CX = 110;
const CY = 104;
const R = 78;

function polar(angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: CX + R * Math.cos(rad),
    y: CY - R * Math.sin(rad),
  };
}

function describeArc(startDeg: number, endDeg: number): string {
  const start = polar(startDeg);
  const end = polar(endDeg);
  const largeArc = Math.abs(startDeg - endDeg) > 180 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${R} ${R} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

function valueToAngle(value: number, min: number, max: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  const frac = (clamped - min) / Math.max(0.001, max - min);
  return 180 - frac * 180;
}

export function LabGauge({ site }: LabGaugeProps) {
  const { gauge, value, finalSign, metricLabelBn, siteLabelBn, aiEscalated } =
    site;
  const { direction, greenLimit, redLimit, min, max } = gauge;

  const segments =
    direction === "lower_is_worse"
      ? [
          { from: min, to: redLimit, color: "#DC2626" },
          { from: redLimit, to: greenLimit, color: "#F59E0B" },
          { from: greenLimit, to: max, color: "#059669" },
        ]
      : [
          { from: min, to: greenLimit, color: "#059669" },
          { from: greenLimit, to: redLimit, color: "#F59E0B" },
          { from: redLimit, to: max, color: "#DC2626" },
        ];

  const needleAngle = valueToAngle(value, min, max);
  const needleRad = (needleAngle * Math.PI) / 180;
  const needleLen = R - 14;
  const nx = CX + needleLen * Math.cos(needleRad);
  const ny = CY - needleLen * Math.sin(needleRad);

  const signBadge =
    finalSign === "severe"
      ? {
          label: "তীব্র লক্ষণ",
          cls: "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]",
        }
      : finalSign === "moderate"
        ? {
            label: "মাঝারি লক্ষণ",
            cls: "border-amber-300 bg-amber-50 text-amber-950",
          }
        : {
            label: "স্বাভাবিক সীমা",
            cls: "border-emerald-200 bg-emerald-50 text-emerald-900",
          };

  return (
    <div className="flex flex-col items-center rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex w-full items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold text-[#0F172A] sm:text-sm">
            {metricLabelBn}
          </p>
          <p className="truncate text-[11px] text-[#475569]">{siteLabelBn}</p>
        </div>
        <Badge
          variant="outline"
          className={`shrink-0 text-[11px] font-bold ${signBadge.cls}`}
        >
          {signBadge.label}
        </Badge>
      </div>

      <svg
        viewBox="0 0 220 126"
        className="mt-2 w-full max-w-[235px]"
        role="img"
        aria-label={`${metricLabelBn}: ${value}`}
      >
        {/* Background track */}
        <path
          d={describeArc(180, 0)}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={16}
          strokeLinecap="round"
        />

        {/* Colored risk bands */}
        {segments.map((seg, idx) => (
          <path
            key={idx}
            d={describeArc(
              valueToAngle(seg.from, min, max),
              valueToAngle(seg.to, min, max)
            )}
            fill="none"
            stroke={seg.color}
            strokeWidth={16}
            strokeLinecap="butt"
            opacity={0.92}
          />
        ))}

        {/* Needle */}
        <line
          x1={CX}
          y1={CY}
          x2={nx}
          y2={ny}
          stroke="#0F172A"
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        <circle cx={CX} cy={CY} r={6} fill="#0F172A" />
        <circle cx={CX} cy={CY} r={2.5} fill="#FFFFFF" />

        {/* Value readout */}
        <text
          x={CX}
          y={CY - 22}
          textAnchor="middle"
          fontSize={22}
          fontWeight={800}
          fill="#0F172A"
        >
          {toBanglaDigits(value.toFixed(1))}
        </text>

        {/* Min / Max ticks */}
        <text x={22} y={120} fontSize={10} fill="#475569" textAnchor="middle">
          {toBanglaDigits(min)}
        </text>
        <text x={198} y={120} fontSize={10} fill="#475569" textAnchor="middle">
          {toBanglaDigits(max)}
        </text>
      </svg>

      <div className="mt-2 flex w-full flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5 text-xs text-[#475569] tabular-nums">
        <span>
          স্বাভাবিক:{" "}
          <strong className="text-emerald-700">
            {direction === "lower_is_worse" ? "≥" : "≤"}{" "}
            {toBanglaDigits(greenLimit)}
          </strong>
        </span>
        <span>
          উচ্চ ঝুঁকি:{" "}
          <strong className="text-[#DC2626]">
            {direction === "lower_is_worse" ? "<" : ">"}{" "}
            {toBanglaDigits(redLimit)}
          </strong>
        </span>
      </div>

      {aiEscalated && (
        <p className="mt-2 w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-950">
          AI ভিশন যাচাইয়ে স্পষ্ট লক্ষণ দেখা যাওয়ায় সতর্কতা বাড়ানো হয়েছে।
        </p>
      )}
    </div>
  );
}
