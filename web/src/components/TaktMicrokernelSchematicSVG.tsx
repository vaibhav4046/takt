"use client";

import { useState } from "react";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

export interface SchematicNode {
  id: string;
  label: string;
  sublabel: string;
  layer: "USER SPACE" | "QNX 8.0 KERNEL" | "/dev/takt0 SERVICE";
  sourceRef: string;
  apis: string;
  evidence: string;
  accent: string;
}

const NODES: SchematicNode[] = [
  {
    id: "safety_client",
    label: "Priority-60 Reflex Loop",
    sublabel: "SCHED_FIFO · 200 Hz · CPU 0",
    layer: "USER SPACE",
    sourceRef: "src/clients/takt_safety_client.c:50-95",
    apis: "sched_setscheduler(SCHED_FIFO, 60) · ClockCycles() · devctl()",
    evidence: `End-to-end /dev/takt0 IPC latency drops 2.1x under contention (66 us -> ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.p50Us} us), 0 missed beats.`,
    accent: "#10B981",
  },
  {
    id: "agent_client",
    label: "Priority-15 Noisy Agent",
    sublabel: "Untrusted SRT · Stress Client",
    layer: "USER SPACE",
    sourceRef: "src/clients/takt_agent_client.c:1-90",
    apis: "ThreadCtl(_NTO_TCTL_RUNMASK) · shm_open_handle()",
    evidence: `HI mode sheds ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentShed.toLocaleString()} / ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.preemptionInternalComparison.phaseBHiIsolated.agentSent.toLocaleString()} LO requests (100%); mid-flight slay -9 leaks 0 SHM.`,
    accent: "#F59E0B",
  },
  {
    id: "qnx_ipc_shm",
    label: "Neutrino IPC & Capability SHM",
    sublabel: "ConnectClientInfoExt · shm_create_handle",
    layer: "QNX 8.0 KERNEL",
    sourceRef: "src/shm_ipc.c & src/devctl_handlers.c",
    apis: "MsgSend() priority inheritance · shm_create_handle(pid) · EACCES/EPERM",
    evidence: `UID 1000 cross-SHM infer rejected with ${VERIFIED_HOST_EVIDENCE.qnxTargetMetrics.shmAclProof.crossInferShmErrno}; unauthorized policy write blocked with EPERM (1).`,
    accent: "#06B6D4",
  },
  {
    id: "amc_gate",
    label: "AMC Mode & Slack Gate",
    sublabel: "Burns-Davis HI/LO · Blanco RTNS 2026",
    layer: "/dev/takt0 SERVICE",
    sourceRef: "src/safety/takt_safety_c11.c (verified vs core_rust/src/amc.rs)",
    apis: "takt_amc_admit() · takt_amc_observe_hi() · PTHREAD_PRIO_INHERIT",
    evidence: "Zero-allocation admission control sheds non-critical LO inference during HI mode transitions.",
    accent: "#06B6D4",
  },
  {
    id: "int8_arena",
    label: "Static Arena INT8 Engine",
    sublabel: "128 B Arena · AVX2 / SSE4.1 / Scalar",
    layer: "/dev/takt0 SERVICE",
    sourceRef: "src/inference_engine.c & src/simd/takt_simd_x86_64.S",
    apis: "mlockall(MCL_CURRENT|MCL_FUTURE) · CPUID/XGETBV dispatch",
    evidence: `Bare in-process compute: 743 ns (0.74 us) p50 (1,223 ns p99), 0-diff across ${VERIFIED_HOST_EVIDENCE.dotParityCases.toLocaleString()} vectors, pidin mem flat at 84K.`,
    accent: "#10B981",
  },
  {
    id: "safety_core",
    label: "Guardrail, Simplex HAC & Audit",
    sublabel: "Pi_safe Projection · slog2 · Watchdog",
    layer: "/dev/takt0 SERVICE",
    sourceRef: "src/safety/takt_safety_c11.c, src/telemetry.c & src/clients/takt_watch.c",
    apis: "procmgr_ability() · slog2f() · TraceEvent() · ESRCH respawn",
    evidence: `50 / 50 adversarial faults caught (25 projected, 25 Simplex HAC); killing taktd triggers ESRCH and 50 ms watchdog respawn.`,
    accent: "#10B981",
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
    <div className="w-full rounded-[12px] border border-[#222833] bg-[#090B0E] p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-[11px] uppercase tracking-wider text-[#06B6D4]">
          Interactive Microkernel Architecture · Click any block to inspect verified QNX 8.0 path
        </div>
        <span className="rounded border border-[#222833] bg-[#11151B] px-2.5 py-0.5 font-mono text-[11px] text-[#94A3B8]">
          procnto-smp-instr · /dev/takt0
        </span>
      </div>

      {/* Responsive Interactive SVG Schematic */}
      <div className="w-full overflow-hidden rounded-[8px] border border-[#222833] bg-[#0B0E14] p-2 sm:p-4">
        <svg
          viewBox="0 0 920 420"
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

          {/* Subtle horizontal swimlanes */}
          <rect x="16" y="14" width="888" height="96" rx="8" fill="#11151B" fillOpacity="0.55" stroke="#1E2530" />
          <text x="30" y="34" fill="#64748B" fontSize="10" fontFamily="monospace" fontWeight="600">
            PLANE 1 · USER SPACE CLIENTS (ISOLATED ADDRESS SPACES)
          </text>

          <rect x="16" y="128" width="888" height="86" rx="8" fill="#11151B" fillOpacity="0.85" stroke="#222833" />
          <text x="30" y="148" fill="#06B6D4" fontSize="10" fontFamily="monospace" fontWeight="600">
            QNX OS 8.0 MICROKERNEL BOUNDARY (procnto-smp-instr)
          </text>

          <rect x="16" y="232" width="888" height="172" rx="8" fill="#11151B" fillOpacity="0.55" stroke="#1E2530" />
          <text x="30" y="252" fill="#10B981" fontSize="10" fontFamily="monospace" fontWeight="600">
            /dev/takt0 RESOURCE MANAGER (taktd · mlockall · procmgr_ability locked · 0 hot-path malloc)
          </text>

          {/* Connections */}
          <path
            d="M250 100 L250 154"
            stroke={isSelected("safety_client") || isSelected("qnx_ipc_shm") ? "#10B981" : "#475569"}
            strokeWidth={isSelected("safety_client") || isSelected("qnx_ipc_shm") ? "2.2" : "1.4"}
            fill="none"
            markerEnd={isSelected("safety_client") || isSelected("qnx_ipc_shm") ? "url(#vecArrowEmerald)" : "url(#vecArrowMuted)"}
          />
          <path
            d="M670 100 L670 154"
            stroke={isSelected("agent_client") ? "#F59E0B" : "#475569"}
            strokeWidth={isSelected("agent_client") ? "2" : "1.4"}
            strokeDasharray="4 3"
            fill="none"
            markerEnd="url(#vecArrowMuted)"
          />
          <path
            d="M460 202 L460 232 L170 264"
            stroke={isSelected("qnx_ipc_shm") || isSelected("amc_gate") ? "#06B6D4" : "#475569"}
            strokeWidth="1.8"
            fill="none"
            markerEnd="url(#vecArrowCyan)"
          />
          <path
            d="M300 324 L340 324"
            stroke={isSelected("amc_gate") || isSelected("int8_arena") ? "#06B6D4" : "#475569"}
            strokeWidth="2"
            fill="none"
            markerEnd="url(#vecArrowCyan)"
          />
          <path
            d="M580 324 L620 324"
            stroke={isSelected("int8_arena") || isSelected("safety_core") ? "#10B981" : "#475569"}
            strokeWidth="2"
            fill="none"
            markerEnd="url(#vecArrowEmerald)"
          />

          {/* Node 1: Priority-60 Safety Client */}
          <g onClick={() => selectNode("safety_client")} className="cursor-pointer">
            <rect
              x="60"
              y="44"
              width="380"
              height="54"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("safety_client") ? "#10B981" : "#222833"}
              strokeWidth={isSelected("safety_client") ? "2" : "1"}
            />
            <text x="80" y="68" fill="#E8EDF5" fontSize="13" fontWeight="600">
              takt_safety_client · Prio 60 SCHED_FIFO
            </text>
            <text x="80" y="86" fill="#10B981" fontSize="10.5" fontFamily="monospace">
              200 Hz reflex · 31 us IPC median · 0 missed beats
            </text>
          </g>

          {/* Node 2: Priority-15 Noisy Agent */}
          <g onClick={() => selectNode("agent_client")} className="cursor-pointer">
            <rect
              x="480"
              y="44"
              width="380"
              height="54"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("agent_client") ? "#F59E0B" : "#222833"}
              strokeWidth={isSelected("agent_client") ? "2" : "1"}
            />
            <text x="500" y="68" fill="#E8EDF5" fontSize="13" fontWeight="600">
              takt_agent_client · Prio 15 SRT / Stress
            </text>
            <text x="500" y="86" fill="#F59E0B" fontSize="10.5" fontFamily="monospace">
              100% shed in HI mode · 0 SHM leaks on slay -9
            </text>
          </g>

          {/* Node 3: Microkernel Boundary */}
          <g onClick={() => selectNode("qnx_ipc_shm")} className="cursor-pointer">
            <rect
              x="60"
              y="156"
              width="800"
              height="46"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("qnx_ipc_shm") ? "#06B6D4" : "#2D3748"}
              strokeWidth={isSelected("qnx_ipc_shm") ? "2" : "1"}
            />
            <text x="460" y="177" textAnchor="middle" fill="#E8EDF5" fontSize="12.5" fontWeight="600">
              MsgSend() Priority Inheritance · ConnectClientInfoExt() UID/PID · shm_create_handle()
            </text>
            <text x="460" y="193" textAnchor="middle" fill="#06B6D4" fontSize="10.5" fontFamily="monospace">
              UID 1000 cross-SHM infer -&gt; EACCES (13) · policy tamper -&gt; EPERM (1)
            </text>
          </g>

          {/* Node 4: AMC Mode & Slack Gate */}
          <g onClick={() => selectNode("amc_gate")} className="cursor-pointer">
            <rect
              x="40"
              y="268"
              width="260"
              height="112"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("amc_gate") ? "#06B6D4" : "#222833"}
              strokeWidth={isSelected("amc_gate") ? "2" : "1"}
            />
            <text x="58" y="294" fill="#E8EDF5" fontSize="13" fontWeight="600">
              1. AMC &amp; Slack Gate
            </text>
            <text x="58" y="314" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              Burns-Davis HI / LO switch
            </text>
            <text x="58" y="334" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              Blanco RTNS 2026 slack check
            </text>
            <text x="58" y="362" fill="#06B6D4" fontSize="10.5" fontFamily="monospace">
              shed: 124,644 / 124,644 LO
            </text>
          </g>

          {/* Node 5: INT8 Engine */}
          <g onClick={() => selectNode("int8_arena")} className="cursor-pointer">
            <rect
              x="340"
              y="268"
              width="240"
              height="112"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("int8_arena") ? "#10B981" : "#222833"}
              strokeWidth={isSelected("int8_arena") ? "2" : "1"}
            />
            <text x="358" y="294" fill="#E8EDF5" fontSize="13" fontWeight="600">
              2. Static INT8 Engine
            </text>
            <text x="358" y="314" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              128 B arena · 4,912 B .takt
            </text>
            <text x="358" y="334" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              AVX2 -&gt; SSE4.1 -&gt; Scalar
            </text>
            <text x="358" y="362" fill="#10B981" fontSize="10.5" fontFamily="monospace">
              743 ns bare compute · 84K flat
            </text>
          </g>

          {/* Node 6: Guardrail + Simplex + Audit */}
          <g onClick={() => selectNode("safety_core")} className="cursor-pointer">
            <rect
              x="620"
              y="268"
              width="260"
              height="112"
              rx="6"
              fill="#090B0E"
              stroke={isSelected("safety_core") ? "#10B981" : "#222833"}
              strokeWidth={isSelected("safety_core") ? "2" : "1"}
            />
            <text x="638" y="294" fill="#E8EDF5" fontSize="13" fontWeight="600">
              3. C11 Guard &amp; Audit
            </text>
            <text x="638" y="314" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              Pi_safe + Simplex HAC switch
            </text>
            <text x="638" y="334" fill="#94A3B8" fontSize="10.5" fontFamily="monospace">
              slog2f() + TraceEvent + 50ms watch
            </text>
            <text x="638" y="362" fill="#10B981" fontSize="10.5" fontFamily="monospace">
              50/50 caught (25 proj, 25 HAC)
            </text>
          </g>
        </svg>
      </div>

      {/* Selected Block Detail Bar */}
      <div className="mt-4 grid gap-3 rounded-[8px] border border-[#222833] bg-[#11151B] p-4 sm:grid-cols-3">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
            {activeNode.layer} · {activeNode.label}
          </div>
          <div className="mt-1 font-mono text-xs text-[#E8EDF5]">{activeNode.sourceRef}</div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
            Kernel / Runtime APIs
          </div>
          <div className="mt-1 font-mono text-xs text-[#06B6D4]">{activeNode.apis}</div>
        </div>
        <div>
          <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
            Verified QNX 8.0 Evidence
          </div>
          <div className="mt-1 text-xs font-medium text-[#10B981]">{activeNode.evidence}</div>
        </div>
      </div>
    </div>
  );
}
