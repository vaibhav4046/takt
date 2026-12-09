"use client";

import { useState } from "react";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

export interface SchematicNode {
  id: string;
  label: string;
  layer: "USER SPACE" | "QNX 8.0 KERNEL" | "/dev/takt0";
  sourceRef: string;
  apis: string;
  evidence: string;
}

const NODES: SchematicNode[] = [
  {
    id: "safety_client",
    label: "Priority-60 Reflex Loop",
    layer: "USER SPACE",
    sourceRef: "src/clients/takt_safety_client.c",
    apis: "sched_setscheduler(SCHED_FIFO, 60) · ClockCycles()",
    evidence: `End-to-end /dev/takt0 IPC drops 2.1x under load (${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} us median), 0 missed beats.`,
  },
  {
    id: "agent_client",
    label: "Priority-15 Noisy Agent",
    layer: "USER SPACE",
    sourceRef: "src/clients/takt_agent_client.c",
    apis: "ThreadCtl(_NTO_TCTL_RUNMASK) · shm_open_handle()",
    evidence: `${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentShed.toLocaleString("en-US")} LO requests shed cleanly; 0 leaked SHM on slay -9.`,
  },
  {
    id: "qnx_ipc_shm",
    label: "Neutrino IPC & Capability SHM",
    layer: "QNX 8.0 KERNEL",
    sourceRef: "src/shm_ipc.c & src/devctl_handlers.c",
    apis: "MsgSend() · ConnectClientInfoExt() · shm_create_handle()",
    evidence: "Cross-UID shared memory infer denied with EACCES (13); policy tamper blocked with EPERM (1).",
  },
  {
    id: "amc_gate",
    label: "AMC Mode & Slack Gate",
    layer: "/dev/takt0",
    sourceRef: "src/safety/takt_safety_c11.c (vs core_rust/amc.rs)",
    apis: "takt_amc_admit() · Burns-Davis HI/LO · RTNS slack",
    evidence: "Aborts non-critical LO traffic on deadline pressure before execution starts.",
  },
  {
    id: "int8_arena",
    label: "Static Arena INT8 Engine",
    layer: "/dev/takt0",
    sourceRef: "src/inference_engine.c & src/simd/takt_simd_x86_64.S",
    apis: "mlockall() · AVX2 -> SSE4.1 -> Scalar CPUID",
    evidence: `Bare INT8 compute: 743 ns (0.74 us) median, 0-diff parity, heap flat at ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.pidinHeapAfter10k}.`,
  },
  {
    id: "safety_core",
    label: "C11 Guardrail & Watchdog",
    layer: "/dev/takt0",
    sourceRef: "src/safety/takt_safety_c11.c, src/telemetry.c, src/clients/takt_watch.c",
    apis: "procmgr_ability() · slog2f() · TraceEvent() · ESRCH",
    evidence: `50 / 50 adversarial faults caught; server kill triggers ESRCH + ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.serverRespawnProof.respawnDelayMs} ms respawn.`,
  },
];

export function TaktMicrokernelSchematicSVG({
  highlightedId,
  onSelectNode,
}: {
  highlightedId?: string;
  onSelectNode?: (id: string) => void;
}) {
  const [internalId, setInternalId] = useState<string>("int8_arena");
  const activeId = highlightedId ?? internalId;
  const activeNode = NODES.find((n) => n.id === activeId) ?? NODES[4];

  function selectNode(id: string) {
    setInternalId(id);
    onSelectNode?.(id);
  }

  const isSelected = (id: string) => activeId === id;

  return (
    <div className="panel p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
        <span className="text-[#94A3B8]">MICROKERNEL ARCHITECTURE · CLICK BLOCK TO INSPECT</span>
        <span className="text-[#06B6D4]">procnto-smp-instr</span>
      </div>

      <div className="w-full overflow-hidden rounded-[8px] border border-[#222833] bg-[#0B0E14] p-2 sm:p-3">
        <svg
          viewBox="0 0 920 340"
          className="h-auto w-full select-none"
          role="img"
          aria-label="Interactive QNX OS 8.0 /dev/takt0 microkernel architecture schematic"
        >
          <defs>
            <marker id="vecArrowCyan" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0.8 L6.5,3.5 L0,6.2 Z" fill="#06B6D4" />
            </marker>
            <marker id="vecArrowEmerald" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0.8 L6.5,3.5 L0,6.2 Z" fill="#10B981" />
            </marker>
            <marker id="vecArrowMuted" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
              <path d="M0,0.8 L6.5,3.5 L0,6.2 Z" fill="#475569" />
            </marker>
          </defs>

          {/* Left Plane Rail (strictly isolated from arrows in x >= 150) */}
          <text x="20" y="48" fill="#64748B" fontSize="10" fontFamily="monospace" fontWeight="600">
            USER SPACE
          </text>
          <text x="20" y="156" fill="#06B6D4" fontSize="10" fontFamily="monospace" fontWeight="600">
            QNX KERNEL
          </text>
          <text x="20" y="274" fill="#10B981" fontSize="10" fontFamily="monospace" fontWeight="600">
            /dev/takt0
          </text>

          {/* Clean vertical connectors (all inside x=150..900, zero text intersections) */}
          <path
            d="M325 74 L325 124"
            stroke={isSelected("safety_client") || isSelected("qnx_ipc_shm") ? "#10B981" : "#475569"}
            strokeWidth={isSelected("safety_client") || isSelected("qnx_ipc_shm") ? "2" : "1.4"}
            fill="none"
            markerEnd={isSelected("safety_client") || isSelected("qnx_ipc_shm") ? "url(#vecArrowEmerald)" : "url(#vecArrowMuted)"}
          />
          <path
            d="M715 74 L715 124"
            stroke={isSelected("agent_client") ? "#F59E0B" : "#475569"}
            strokeWidth={isSelected("agent_client") ? "2" : "1.4"}
            strokeDasharray="4 3"
            fill="none"
            markerEnd="url(#vecArrowMuted)"
          />
          <path
            d="M520 176 L520 202 L265 202 L265 224"
            stroke={isSelected("qnx_ipc_shm") || isSelected("amc_gate") ? "#06B6D4" : "#475569"}
            strokeWidth="1.8"
            fill="none"
            markerEnd="url(#vecArrowCyan)"
          />
          <path
            d="M385 270 L415 270"
            stroke={isSelected("amc_gate") || isSelected("int8_arena") ? "#06B6D4" : "#475569"}
            strokeWidth="1.8"
            fill="none"
            markerEnd="url(#vecArrowCyan)"
          />
          <path
            d="M635 270 L665 270"
            stroke={isSelected("int8_arena") || isSelected("safety_core") ? "#10B981" : "#475569"}
            strokeWidth="1.8"
            fill="none"
            markerEnd="url(#vecArrowEmerald)"
          />

          {/* Row 1: Clients */}
          <g onClick={() => selectNode("safety_client")} className="cursor-pointer">
            <rect
              x="150"
              y="22"
              width="350"
              height="52"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("safety_client") ? "#10B981" : "#222833"}
              strokeWidth={isSelected("safety_client") ? "2" : "1"}
            />
            <text x="168" y="45" fill="#E8EDF5" fontSize="12.5" fontWeight="600">
              takt_safety_client · Priority 60
            </text>
            <text x="168" y="63" fill="#10B981" fontSize="10.5" fontFamily="monospace">
              SCHED_FIFO · 200 Hz · 31 us IPC
            </text>
          </g>

          <g onClick={() => selectNode("agent_client")} className="cursor-pointer">
            <rect
              x="540"
              y="22"
              width="350"
              height="52"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("agent_client") ? "#F59E0B" : "#222833"}
              strokeWidth={isSelected("agent_client") ? "2" : "1"}
            />
            <text x="558" y="45" fill="#E8EDF5" fontSize="12.5" fontWeight="600">
              takt_agent_client · Priority 15
            </text>
            <text x="558" y="63" fill="#F59E0B" fontSize="10.5" fontFamily="monospace">
              Untrusted SRT · Shed in HI mode
            </text>
          </g>

          {/* Row 2: Microkernel Boundary */}
          <g onClick={() => selectNode("qnx_ipc_shm")} className="cursor-pointer">
            <rect
              x="150"
              y="126"
              width="740"
              height="50"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("qnx_ipc_shm") ? "#06B6D4" : "#2D3748"}
              strokeWidth={isSelected("qnx_ipc_shm") ? "2" : "1"}
            />
            <text x="520" y="148" textAnchor="middle" fill="#E8EDF5" fontSize="12.5" fontWeight="600">
              MsgSend() Priority Inheritance · ConnectClientInfoExt() · shm_create_handle()
            </text>
            <text x="520" y="165" textAnchor="middle" fill="#06B6D4" fontSize="10.5" fontFamily="monospace">
              Kernel-verified UID/PID · EACCES / EPERM enforcement
            </text>
          </g>

          {/* Row 3: /dev/takt0 Stages */}
          <g onClick={() => selectNode("amc_gate")} className="cursor-pointer">
            <rect
              x="150"
              y="226"
              width="235"
              height="88"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("amc_gate") ? "#06B6D4" : "#222833"}
              strokeWidth={isSelected("amc_gate") ? "2" : "1"}
            />
            <text x="166" y="254" fill="#E8EDF5" fontSize="12.5" fontWeight="600">
              1. AMC &amp; Slack Gate
            </text>
            <text x="166" y="276" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              HI / LO mode switcher
            </text>
            <text x="166" y="295" fill="#06B6D4" fontSize="10.5" fontFamily="monospace">
              Blanco RTNS slack gate
            </text>
          </g>

          <g onClick={() => selectNode("int8_arena")} className="cursor-pointer">
            <rect
              x="415"
              y="226"
              width="220"
              height="88"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("int8_arena") ? "#10B981" : "#222833"}
              strokeWidth={isSelected("int8_arena") ? "2" : "1"}
            />
            <text x="431" y="254" fill="#E8EDF5" fontSize="12.5" fontWeight="600">
              2. Static INT8 Engine
            </text>
            <text x="431" y="276" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              AVX2 -&gt; SSE4.1 -&gt; Scalar
            </text>
            <text x="431" y="295" fill="#10B981" fontSize="10.5" fontFamily="monospace">
              mlockall() · 0 malloc
            </text>
          </g>

          <g onClick={() => selectNode("safety_core")} className="cursor-pointer">
            <rect
              x="665"
              y="226"
              width="225"
              height="88"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("safety_core") ? "#10B981" : "#222833"}
              strokeWidth={isSelected("safety_core") ? "2" : "1"}
            />
            <text x="681" y="254" fill="#E8EDF5" fontSize="12.5" fontWeight="600">
              3. C11 Guard &amp; Audit
            </text>
            <text x="681" y="276" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              Pi_safe + Simplex HAC
            </text>
            <text x="681" y="295" fill="#10B981" fontSize="10.5" fontFamily="monospace">
              slog2 + TraceEvent
            </text>
          </g>
        </svg>
      </div>

      {/* Selected Block 1-Line Inspector */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#222833] bg-[#090B0E] px-4 py-3 font-mono text-xs">
        <span className="text-[#E8EDF5]">
          <strong className="text-[#06B6D4]">{activeNode.label}</strong> ({activeNode.sourceRef})
        </span>
        <span className="text-[#10B981]">{activeNode.evidence}</span>
      </div>
    </div>
  );
}
