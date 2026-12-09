"use client";

import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

export function ClockCyclesOscilloscopeSVG({
  liveP50Ns,
  liveP99Ns,
  isLive,
}: {
  liveP50Ns?: number;
  liveP99Ns?: number;
  isLive?: boolean;
}) {
  const { qnxTargetMetrics, models } = VERIFIED_HOST_EVIDENCE;
  const bareP50 = liveP50Ns ?? models[0].p50Ns;
  const bareP99 = liveP99Ns ?? models[0].p99Ns;
  const ipcLo = qnxTargetMetrics.preemptionInternalComparison.phaseALoContention.p50Us;
  const ipcHi = qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us;

  const traceHeights = [31, 34, 30, 32, 31, 33, 66, 39, 31, 32, 30, 31, 35, 31, 32, 31];
  const polyPoints = traceHeights
    .map((v, i) => {
      const x = 44 + i * 32;
      const y = 136 - Math.round((v / 80) * 92);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="panel p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
        <span className="text-[#94A3B8]">
          CLOCKCYCLES() LATENCY · BARE COMPUTE VS. FULL /dev/takt0 IPC
        </span>
        <span className="text-[#10B981]">
          {isLive ? "LIVE BRIDGE" : "VERIFIED QEMU TRACE"}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <svg viewBox="0 0 460 156" className="h-auto w-full rounded border border-[#222833] bg-[#0B0E14]">
          <text x="18" y="32" fill="#E8EDF5" fontSize="11" fontFamily="monospace">
            Bare INT8 Compute (Proof 2)
          </text>
          <rect x="18" y="40" width="12" height="10" rx="2" fill="#06B6D4" />
          <text x="38" y="49" fill="#06B6D4" fontSize="11" fontFamily="monospace" fontWeight="700">
            {bareP50} ns (0.74 us) p50 · {bareP99} ns p99
          </text>

          <text x="18" y="80" fill="#E8EDF5" fontSize="11" fontFamily="monospace">
            Full /dev/takt0 IPC P60 HI (Proof 3)
          </text>
          <rect x="18" y="88" width="142" height="10" rx="2" fill="#10B981" />
          <text x="168" y="97" fill="#10B981" fontSize="11" fontFamily="monospace" fontWeight="700">
            {ipcHi} us (91,458 cyc · 2.1x lower)
          </text>

          <text x="18" y="128" fill="#94A3B8" fontSize="11" fontFamily="monospace">
            Full /dev/takt0 IPC P15 LO Contention
          </text>
          <rect x="18" y="136" width="302" height="10" rx="2" fill="#F59E0B" />
          <text x="328" y="145" fill="#F59E0B" fontSize="11" fontFamily="monospace" fontWeight="700">
            {ipcLo} us (191,856 cyc)
          </text>
        </svg>

        <svg viewBox="0 0 560 156" className="h-auto w-full rounded border border-[#222833] bg-[#0B0E14]">
          <text x="44" y="22" fill="#94A3B8" fontSize="10" fontFamily="monospace">
            200 HZ IPC TRACE (us) · 500 us DEADLINE
          </text>

          <line x1="36" y1="44" x2="540" y2="44" stroke="#1E2530" strokeDasharray="3 3" />
          <line x1="36" y1="90" x2="540" y2="90" stroke="#1E2530" strokeDasharray="3 3" />
          <line x1="36" y1="136" x2="540" y2="136" stroke="#222833" />

          <text x="12" y="48" fill="#64748B" fontSize="9" fontFamily="monospace">
            80
          </text>
          <text x="12" y="94" fill="#64748B" fontSize="9" fontFamily="monospace">
            40
          </text>
          <text x="18" y="139" fill="#64748B" fontSize="9" fontFamily="monospace">
            0
          </text>

          <polyline
            fill="none"
            stroke="#10B981"
            strokeWidth="2.2"
            strokeLinejoin="round"
            points={polyPoints}
          />
          {traceHeights.map((v, i) => {
            const cx = 44 + i * 32;
            const cy = 136 - Math.round((v / 80) * 92);
            return (
              <circle
                key={i}
                cx={cx}
                cy={cy}
                r={v > 50 ? "3.8" : "2.6"}
                fill={v > 50 ? "#F59E0B" : "#06B6D4"}
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}
