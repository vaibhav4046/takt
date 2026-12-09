"use client";

import type { TaktAmcMode, TaktVerdict } from "@/lib/taktEngine";

export function SimplexAmcDiagramSVG({
  verdict,
  amcMode,
  lastSource = "CONSOLE",
}: {
  verdict: TaktVerdict;
  amcMode: TaktAmcMode;
  lastSource?: "CONSOLE" | "VOICE" | "MCP" | "CRON";
}) {
  const isAuthorized = verdict === "AUTHORIZED";
  const isProjected = verdict === "PROJECTED";
  const isHac = verdict === "SIMPLEX_HAC" || verdict === "BLOCKED";
  const isHi = amcMode === "HI";

  const verdictColor = isAuthorized ? "#10B981" : isProjected ? "#F59E0B" : "#EF4444";

  return (
    <div className="rounded-[10px] border border-[#222833] bg-[#11151B] p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
          Live Simplex Switch &amp; Burns-Davis AMC State Machine
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
          <span className="rounded border border-[#222833] bg-[#090B0E] px-2 py-0.5 text-[#06B6D4]">
            TRIGGER: {lastSource}
          </span>
          <span
            className="rounded border px-2 py-0.5 font-semibold"
            style={{
              color: isHi ? "#F59E0B" : "#10B981",
              borderColor: isHi ? "#F59E0B55" : "#10B98155",
              backgroundColor: isHi ? "#F59E0B14" : "#10B98114",
            }}
          >
            AMC: {isHi ? "HI-CRITICALITY (SHED LO)" : "LO-NOMINAL"}
          </span>
          <span
            className="rounded border px-2 py-0.5 font-semibold"
            style={{
              color: verdictColor,
              borderColor: `${verdictColor}55`,
              backgroundColor: `${verdictColor}14`,
            }}
          >
            {verdict}
          </span>
        </div>
      </div>

      <svg
        viewBox="0 0 820 220"
        className="h-auto w-full"
        role="img"
        aria-label={`Simplex and AMC live state machine: AMC ${amcMode}, verdict ${verdict}`}
      >
        <defs>
          <marker id="smArrActive" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0.8 L6.5,3.5 L0,6.2 Z" fill={verdictColor} />
          </marker>
          <marker id="smArrCyan" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,0.8 L6.5,3.5 L0,6.2 Z" fill="#06B6D4" />
          </marker>
        </defs>

        {/* Left: AMC Admission Gate */}
        <rect
          x="14"
          y="36"
          width="162"
          height="148"
          rx="6"
          fill="#090B0E"
          stroke={isHi ? "#F59E0B" : "#06B6D4"}
          strokeWidth="1.6"
        />
        <text x="95" y="60" textAnchor="middle" fill="#E8EDF5" fontSize="12" fontWeight="600">
          AMC Gate
        </text>
        <rect
          x="28"
          y="74"
          width="134"
          height="38"
          rx="4"
          fill="#11151B"
          stroke={!isHi ? "#10B981" : "#222833"}
          strokeWidth={!isHi ? "1.6" : "1"}
        />
        <text x="95" y="97" textAnchor="middle" fill={!isHi ? "#10B981" : "#64748B"} fontSize="10.5" fontFamily="monospace">
          LO-NOMINAL
        </text>
        <rect
          x="28"
          y="124"
          width="134"
          height="38"
          rx="4"
          fill="#11151B"
          stroke={isHi ? "#F59E0B" : "#222833"}
          strokeWidth={isHi ? "1.6" : "1"}
        />
        <text x="95" y="147" textAnchor="middle" fill={isHi ? "#F59E0B" : "#64748B"} fontSize="10.5" fontFamily="monospace">
          HI-CRITICALITY
        </text>

        {/* Middle Top: HPC INT8 */}
        <rect
          x="224"
          y="24"
          width="174"
          height="66"
          rx="6"
          fill="#090B0E"
          stroke={isAuthorized || isProjected ? verdictColor : "#222833"}
          strokeWidth={isAuthorized || isProjected ? "1.8" : "1"}
        />
        <text x="311" y="51" textAnchor="middle" fill="#E8EDF5" fontSize="12" fontWeight="600">
          HPC INT8 Model
        </text>
        <text x="311" y="70" textAnchor="middle" fill="#06B6D4" fontSize="10" fontFamily="monospace">
          743 ns bare compute
        </text>

        {/* Middle Bottom: HAC Baseline */}
        <rect
          x="224"
          y="130"
          width="174"
          height="66"
          rx="6"
          fill="#090B0E"
          stroke={isHac ? verdictColor : "#222833"}
          strokeWidth={isHac ? "1.8" : "1"}
        />
        <text x="311" y="157" textAnchor="middle" fill="#E8EDF5" fontSize="12" fontWeight="600">
          Simplex HAC Base
        </text>
        <text x="311" y="176" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
          Zero-risk hold cmd
        </text>

        {/* Right: Decision Switch */}
        <rect
          x="448"
          y="46"
          width="190"
          height="128"
          rx="6"
          fill="#090B0E"
          stroke={verdictColor}
          strokeWidth="1.8"
        />
        <text x="543" y="74" textAnchor="middle" fill="#E8EDF5" fontSize="12" fontWeight="600">
          C11 Guard Switch
        </text>
        <text x="543" y="96" textAnchor="middle" fill="#94A3B8" fontSize="10" fontFamily="monospace">
          G_rob(a_t) + Epoch + UID
        </text>
        <rect x="466" y="114" width="154" height="36" rx="4" fill="#11151B" stroke={`${verdictColor}88`} />
        <text x="543" y="136" textAnchor="middle" fill={verdictColor} fontSize="11" fontFamily="monospace" fontWeight="700">
          {isAuthorized ? "PASS HPC" : isProjected ? "PROJECT Pi_safe" : "ATOMIC HAC"}
        </text>

        {/* Actuator Output */}
        <rect x="684" y="68" width="120" height="84" rx="6" fill="#090B0E" stroke="#222833" strokeWidth="1.2" />
        <text x="744" y="102" textAnchor="middle" fill="#E8EDF5" fontSize="12" fontWeight="600">
          Actuator Out
        </text>
        <text x="744" y="122" textAnchor="middle" fill="#10B981" fontSize="10" fontFamily="monospace">
          slog2 + Trace
        </text>

        {/* Flows */}
        <path d="M176 92 L222 58" stroke="#06B6D4" strokeWidth="1.6" fill="none" markerEnd="url(#smArrCyan)" />
        <path d="M176 138 L222 162" stroke="#475569" strokeWidth="1.4" strokeDasharray="4 3" fill="none" />
        <path
          d="M398 57 L446 92"
          stroke={!isHac ? verdictColor : "#334155"}
          strokeWidth={!isHac ? "2" : "1.2"}
          fill="none"
          markerEnd={!isHac ? "url(#smArrActive)" : undefined}
        />
        <path
          d="M398 163 L446 128"
          stroke={isHac ? verdictColor : "#334155"}
          strokeWidth={isHac ? "2" : "1.2"}
          fill="none"
          markerEnd={isHac ? "url(#smArrActive)" : undefined}
        />
        <path d="M638 110 L682 110" stroke={verdictColor} strokeWidth="2.2" fill="none" markerEnd="url(#smArrActive)" />
      </svg>
    </div>
  );
}
