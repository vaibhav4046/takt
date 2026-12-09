"use client";

import type { TaktVerdict } from "@/lib/taktEngine";

interface SimplexDiagramProps {
  verdict: TaktVerdict;
}

export function SimplexDiagram({ verdict }: SimplexDiagramProps) {
  const isHac = verdict === "SIMPLEX_HAC" || verdict === "BLOCKED";
  const isProjected = verdict === "PROJECTED";
  const activeColor = isHac ? "#EF4444" : isProjected ? "#F59E0B" : "#10B981";

  return (
    <div className="panel p-4">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-wider text-[#8B95A7]">
          Simplex Switch Architecture (Sha 2001 + Or 2026)
        </span>
        <span
          className="rounded px-2 py-0.5 font-mono text-[11px] font-semibold"
          style={{
            color: activeColor,
            backgroundColor: `${activeColor}18`,
            border: `1px solid ${activeColor}66`,
          }}
        >
          ACTIVE PATH: {verdict}
        </span>
      </div>

      <svg
        viewBox="0 0 640 230"
        className="h-auto w-full"
        role="img"
        aria-label="Simplex architecture switch diagram routing between Complex INT8 Subsystem and High-Assurance Safety Subsystem"
      >
        {/* Outer feedback loop */}
        <path
          d="M 590 120 L 615 120 L 615 18 L 115 18 L 115 48"
          fill="none"
          stroke="#222833"
          strokeWidth="2"
        />
        <path
          d="M 615 120 L 615 212 L 115 212 L 115 186"
          fill="none"
          stroke="#222833"
          strokeWidth="2"
        />
        <path
          d="M 615 58 L 368 58"
          fill="none"
          stroke="#06B6D4"
          strokeWidth="1.5"
          strokeDasharray="4 3"
        />
        <text x="530" y="138" fill="#8B95A7" fontSize="10" fontFamily="monospace">
          Sensor Epoch
        </text>

        {/* Isolation box (/dev/takt0) */}
        <rect
          x="18"
          y="36"
          width="202"
          height="162"
          rx="4"
          fill="#0C1016"
          stroke="#222833"
          strokeDasharray="5 3"
        />
        <text x="28" y="50" fill="#06B6D4" fontSize="10" fontFamily="monospace">
          /dev/takt0 (mlockall static)
        </text>

        {/* Safety Subsystem (HAC) */}
        <rect
          x="32"
          y="60"
          width="174"
          height="52"
          rx="4"
          fill={isHac ? "#2A1215" : "#11151B"}
          stroke={isHac ? "#EF4444" : "#222833"}
          strokeWidth={isHac ? "2" : "1"}
        />
        <text x="44" y="82" fill="#E8EDF5" fontSize="11" fontWeight="600" fontFamily="monospace">
          Safety Subsystem (HAC)
        </text>
        <text x="44" y="99" fill="#8B95A7" fontSize="10" fontFamily="monospace">
          Deterministic Safe Baseline
        </text>

        {/* Complex Subsystem (INT8 ONNX Engine) */}
        <rect
          x="32"
          y="130"
          width="174"
          height="54"
          rx="4"
          fill={!isHac ? "#0D1F1A" : "#11151B"}
          stroke={!isHac ? activeColor : "#222833"}
          strokeWidth={!isHac ? "2" : "1"}
        />
        <text x="44" y="152" fill="#E8EDF5" fontSize="11" fontWeight="600" fontFamily="monospace">
          Complex Subsystem (HPC)
        </text>
        <text x="44" y="169" fill="#8B95A7" fontSize="10" fontFamily="monospace">
          INT8 .takt Engine (AVX2)
        </text>

        {/* Decision Logic (Guardrail + AMC + Deadline) */}
        <rect
          x="248"
          y="32"
          width="148"
          height="56"
          rx="4"
          fill="#11151B"
          stroke="#06B6D4"
          strokeWidth="1.5"
        />
        <text x="260" y="53" fill="#E8EDF5" fontSize="11" fontWeight="600" fontFamily="monospace">
          Decision Logic
        </text>
        <text x="260" y="70" fill="#06B6D4" fontSize="10" fontFamily="monospace">
          G_rob + Pi_safe + AMC
        </text>
        <line x1="322" y1="88" x2="322" y2="108" stroke="#06B6D4" strokeWidth="2" />

        {/* Switch node */}
        <line x1="206" y1="86" x2="294" y2="86" stroke={isHac ? "#EF4444" : "#334155"} strokeWidth="2" />
        <line x1="206" y1="156" x2="294" y2="156" stroke={!isHac ? activeColor : "#334155"} strokeWidth="2" />

        <circle cx="322" cy="120" r="18" fill="#11151B" stroke={activeColor} strokeWidth="2" />
        {/* Switch lever */}
        <line
          x1="322"
          y1="120"
          x2="294"
          y2={isHac ? "86" : "156"}
          stroke={activeColor}
          strokeWidth="3"
        />

        {/* Actuator Command -> Plant */}
        <line x1="340" y1="120" x2="458" y2="120" stroke={activeColor} strokeWidth="2.5" />
        <text x="352" y="112" fill={activeColor} fontSize="10" fontFamily="monospace">
          Authorized Cmd
        </text>

        <rect x="460" y="96" width="130" height="48" rx="4" fill="#11151B" stroke="#222833" strokeWidth="1.5" />
        <text x="488" y="117" fill="#E8EDF5" fontSize="11" fontWeight="600" fontFamily="monospace">
          Physical Plant
        </text>
        <text x="480" y="133" fill="#8B95A7" fontSize="10" fontFamily="monospace">
          Actuators / Drive
        </text>
      </svg>
    </div>
  );
}
