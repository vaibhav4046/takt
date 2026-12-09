"use client";

import type { TaktVerdict } from "@/lib/taktEngine";

export function SimplexDiagram({ verdict }: { verdict: TaktVerdict }) {
  const isAuthorized = verdict === "AUTHORIZED";
  const isProjected = verdict === "PROJECTED";
  const isHac = verdict === "SIMPLEX_HAC" || verdict === "BLOCKED";

  return (
    <div className="rounded-[28px] border border-[#333336] bg-[#161617] p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wider text-[#86868b]">
            Lui Sha Simplex Switch + Safe-Set Projection
          </div>
          <div className="mt-1 text-base font-semibold text-[#f5f5f7]">
            Microkernel Execution Path (arXiv:2606.00090)
          </div>
        </div>
        <span
          className={`rounded-[980px] border px-3 py-1 font-mono text-xs font-semibold ${
            isAuthorized
              ? "border-[#00d959]/40 bg-[#00d959]/10 text-[#00d959]"
              : isProjected
              ? "border-[#f59e0b]/40 bg-[#f59e0b]/10 text-[#f59e0b]"
              : "border-[#ef4444]/40 bg-[#ef4444]/10 text-[#ef4444]"
          }`}
        >
          ACTIVE: {verdict}
        </span>
      </div>

      <svg
        viewBox="0 0 760 220"
        className="w-full"
        role="img"
        aria-label={`Simplex execution diagram showing verdict ${verdict}`}
      >
        <defs>
          <marker id="arrowBlue" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1 L7,4 L0,7 Z" fill="#2997ff" />
          </marker>
          <marker id="arrowGreen" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1 L7,4 L0,7 Z" fill="#00d959" />
          </marker>
          <marker id="arrowAmber" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1 L7,4 L0,7 Z" fill="#f59e0b" />
          </marker>
          <marker id="arrowRed" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,1 L7,4 L0,7 Z" fill="#ef4444" />
          </marker>
        </defs>

        {/* Client Node */}
        <rect x="16" y="72" width="136" height="76" rx="16" fill="#000000" stroke="#333336" strokeWidth="1.5" />
        <text x="84" y="104" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          Client App
        </text>
        <text x="84" y="124" textAnchor="middle" fill="#86868b" fontSize="10" fontFamily="monospace">
          MsgSend + SHM
        </text>

        {/* HPC INT8 Inference */}
        <rect
          x="196"
          y="22"
          width="174"
          height="66"
          rx="16"
          fill="#000000"
          stroke={isAuthorized ? "#00d959" : "#2997ff"}
          strokeWidth={isAuthorized ? "2" : "1.5"}
        />
        <text x="283" y="50" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          HPC INT8 Model
        </text>
        <text x="283" y="68" textAnchor="middle" fill="#67e8f9" fontSize="10" fontFamily="monospace">
          AVX2 / SSE4.1 Static
        </text>

        {/* HAC Baseline */}
        <rect
          x="196"
          y="132"
          width="174"
          height="66"
          rx="16"
          fill="#000000"
          stroke={isHac ? "#ef4444" : "#333336"}
          strokeWidth={isHac ? "2" : "1.5"}
        />
        <text x="283" y="160" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          Simplex HAC Base
        </text>
        <text x="283" y="178" textAnchor="middle" fill="#86868b" fontSize="10" fontFamily="monospace">
          Deterministic Safe Cmd
        </text>

        {/* Guardrail + Safe-Set Projection */}
        <rect
          x="422"
          y="58"
          width="176"
          height="104"
          rx="18"
          fill="#000000"
          stroke={isProjected ? "#f59e0b" : isHac ? "#ef4444" : "#00d959"}
          strokeWidth="2"
        />
        <text x="510" y="92" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          Guardrail Switch
        </text>
        <text x="510" y="112" textAnchor="middle" fill="#86868b" fontSize="10" fontFamily="monospace">
          G_rob(a_t) + Epoch ACL
        </text>
        <text
          x="510"
          y="136"
          textAnchor="middle"
          fill={isAuthorized ? "#00d959" : isProjected ? "#f59e0b" : "#ef4444"}
          fontSize="11"
          fontFamily="monospace"
          fontWeight="600"
        >
          {isAuthorized ? "PASS HPC" : isProjected ? "PROJECT SAFE SET" : "ATOMIC HAC"}
        </text>

        {/* Actuator Output */}
        <rect x="642" y="72" width="102" height="76" rx="16" fill="#000000" stroke="#333336" strokeWidth="1.5" />
        <text x="693" y="104" textAnchor="middle" fill="#f5f5f7" fontSize="13" fontWeight="600">
          Actuator
        </text>
        <text x="693" y="124" textAnchor="middle" fill="#00d959" fontSize="10" fontFamily="monospace">
          slog2 Audit
        </text>

        {/* Paths */}
        <path d="M152 96 L194 58" stroke="#2997ff" strokeWidth="1.75" fill="none" markerEnd="url(#arrowBlue)" />
        <path d="M152 124 L194 162" stroke="#6e6e73" strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
        <path
          d="M370 55 L420 90"
          stroke={isProjected ? "#f59e0b" : isAuthorized ? "#00d959" : "#6e6e73"}
          strokeWidth={isAuthorized || isProjected ? "2" : "1.5"}
          fill="none"
          markerEnd={isProjected ? "url(#arrowAmber)" : "url(#arrowGreen)"}
        />
        <path
          d="M370 165 L420 130"
          stroke={isHac ? "#ef4444" : "#6e6e73"}
          strokeWidth={isHac ? "2.2" : "1.5"}
          fill="none"
          markerEnd={isHac ? "url(#arrowRed)" : undefined}
        />
        <path
          d="M598 110 L640 110"
          stroke={isAuthorized ? "#00d959" : isProjected ? "#f59e0b" : "#ef4444"}
          strokeWidth="2.2"
          fill="none"
          markerEnd={isAuthorized ? "url(#arrowGreen)" : isProjected ? "url(#arrowAmber)" : "url(#arrowRed)"}
        />
      </svg>
    </div>
  );
}
