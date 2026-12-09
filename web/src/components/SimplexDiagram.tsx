"use client";

import type { TaktVerdict } from "@/lib/taktEngine";

export function SimplexDiagram({ verdict }: { verdict: TaktVerdict }) {
  const isAuthorized = verdict === "AUTHORIZED";
  const isProjected = verdict === "PROJECTED";
  const isHac = verdict === "SIMPLEX_HAC" || verdict === "BLOCKED";

  const activeColor = isAuthorized ? "#00d959" : isProjected ? "#f59e0b" : "#ef4444";

  return (
    <div className="rounded-[24px] border border-[#2c2c2e] bg-[#0a0a0b] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div className="text-xs font-medium text-[#86868b]">
          Decision Flow (Simplex Switch &amp; Safe-Set Projection)
        </div>
        <span
          className="rounded-[980px] border px-3 py-0.5 font-mono text-[11px]"
          style={{ color: activeColor, borderColor: `${activeColor}40` }}
        >
          {isAuthorized
            ? "Allowed"
            : isProjected
            ? "Clamped to Safe Limit"
            : isHac && verdict === "SIMPLEX_HAC"
            ? "Safe Fallback Active"
            : "Blocked"}
        </span>
      </div>

      <svg
        viewBox="0 0 760 210"
        className="w-full"
        role="img"
        aria-label={`Takt safety decision path: ${verdict}`}
      >
        <defs>
          <marker id="arrGray" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,1 L6,3.5 L0,6 Z" fill="#6e6e73" />
          </marker>
          <marker id="arrActive" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
            <path d="M0,1 L6,3.5 L0,6 Z" fill={activeColor} />
          </marker>
        </defs>

        <rect x="16" y="70" width="132" height="70" rx="14" fill="#141416" stroke="#2c2c2e" strokeWidth="1.25" />
        <text x="82" y="102" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          App Request
        </text>
        <text x="82" y="120" textAnchor="middle" fill="#86868b" fontSize="10" fontFamily="monospace">
          MsgSend + SHM
        </text>

        <rect
          x="196"
          y="22"
          width="172"
          height="62"
          rx="14"
          fill="#141416"
          stroke={isAuthorized || isProjected ? "#f5f5f7" : "#2c2c2e"}
          strokeWidth="1.25"
        />
        <text x="282" y="49" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          INT8 AI Model
        </text>
        <text x="282" y="67" textAnchor="middle" fill="#86868b" fontSize="10" fontFamily="monospace">
          Fixed-memory pass
        </text>

        <rect
          x="196"
          y="126"
          width="172"
          height="62"
          rx="14"
          fill="#141416"
          stroke={isHac ? activeColor : "#2c2c2e"}
          strokeWidth="1.25"
        />
        <text x="282" y="153" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          Safe Fallback
        </text>
        <text x="282" y="171" textAnchor="middle" fill="#86868b" fontSize="10" fontFamily="monospace">
          Verified zero-risk hold
        </text>

        <rect
          x="422"
          y="56"
          width="176"
          height="98"
          rx="16"
          fill="#141416"
          stroke={activeColor}
          strokeWidth="1.5"
        />
        <text x="510" y="90" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          Safety Guard
        </text>
        <text x="510" y="109" textAnchor="middle" fill="#86868b" fontSize="10" fontFamily="monospace">
          Limits + Age + UID
        </text>
        <text
          x="510"
          y="132"
          textAnchor="middle"
          fill={activeColor}
          fontSize="11"
          fontFamily="monospace"
          fontWeight="600"
        >
          {isAuthorized ? "PASS" : isProjected ? "CLAMP" : "FALLBACK"}
        </text>

        <rect x="642" y="70" width="102" height="70" rx="14" fill="#141416" stroke="#2c2c2e" strokeWidth="1.25" />
        <text x="693" y="102" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          Actuator
        </text>
        <text x="693" y="120" textAnchor="middle" fill="#86868b" fontSize="10" fontFamily="monospace">
          slog2 log
        </text>

        <path d="M148 94 L194 56" stroke="#6e6e73" strokeWidth="1.4" fill="none" markerEnd="url(#arrGray)" />
        <path d="M148 116 L194 156" stroke="#3f3f46" strokeWidth="1.25" strokeDasharray="4 4" fill="none" />
        <path
          d="M368 53 L420 88"
          stroke={!isHac ? activeColor : "#3f3f46"}
          strokeWidth={!isHac ? "1.8" : "1.25"}
          fill="none"
          markerEnd={!isHac ? "url(#arrActive)" : undefined}
        />
        <path
          d="M368 157 L420 122"
          stroke={isHac ? activeColor : "#3f3f46"}
          strokeWidth={isHac ? "1.8" : "1.25"}
          fill="none"
          markerEnd={isHac ? "url(#arrActive)" : undefined}
        />
        <path
          d="M598 105 L640 105"
          stroke={activeColor}
          strokeWidth="2"
          fill="none"
          markerEnd="url(#arrActive)"
        />
      </svg>
    </div>
  );
}
