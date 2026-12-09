"use client";

import Link from "next/link";
import { useState } from "react";
import { ClockCyclesOscilloscopeSVG } from "@/components/ClockCyclesOscilloscopeSVG";
import { TaktMicrokernelSchematicSVG } from "@/components/TaktMicrokernelSchematicSVG";
import { useTaktActions } from "@/components/TaktActionContext";
import { VERIFIED_HOST_EVIDENCE } from "@/data/verified_evidence";

const TEAM_WORKFLOWS = [
  {
    role: "AI / Perception Engineer",
    summary:
      "Compile PyTorch and ONNX policies into compact integer .takt binaries with verified 0-diff parity.",
    cmd: "python3 tools/onnx2takt.py && python3 tools/verify_parity.py",
    detail:
      "4,912-byte flat binary (128 B static arena) with 98.9% argmax agreement vs FP32 ONNX.",
  },
  {
    role: "Embedded QNX Engineer",
    summary:
      "Link /dev/takt0 over devctl() and shm_create_handle() with SCHED_FIFO priority inheritance.",
    cmd: "make -j4 qnx-x86 USE_RUST_CORE=0 && make -j4 qnx-aarch64 USE_RUST_CORE=0",
    detail:
      "Runs zero-allocation strict C11 runtime safety core (src/safety/takt_safety_c11.c, verified bit-exact against #![no_std] core_rust/).",
  },
  {
    role: "Safety & Verification Engineer",
    summary:
      "Tune torque, sensor-delay, and deadline bounds, inspect tracelogger traces, and export slog2 evidence.",
    cmd: "./scripts/verify.sh && python tools/takt_cron.py --once",
    detail:
      "50/50 adversarial faults caught (25 projected, 25 Simplex HAC) + live tracelogger/traceprinter proof.",
  },
];

const VERTICALS = [
  {
    name: "Robotics & Humanoids",
    ecosystems: "QNX OS for Safety 8.0 + NVIDIA IGX Thor · Apex.OS · Kawada NEXTAGE",
    detail:
      "200 Hz balance and obstacle reflex loops preempt background planning agents with 31 us IPC median and torque safe-set clamping.",
  },
  {
    name: "Automotive SDV & ADAS",
    ecosystems: "Vector/QNX Alloy Kore · NVIDIA DRIVE AGX Thor · Horizon Journey 6",
    detail:
      "Isolates untrusted cockpit agent apps from braking and driver monitoring on one SoC using shm_create_handle() and ConnectClientInfoExt().",
  },
  {
    name: "Medical Devices",
    ecosystems: "Surgical robotics (Kinova + QNX) · Patient monitors & ventilators",
    detail:
      "Fixed 84K heap across 10,000 inferences (558 ns bare waveform triage compute) with monotonic slog2 audit trails.",
  },
  {
    name: "Industrial & Edge AI",
    ecosystems: "Air-gapped factory PLCs · AMRs · Hailo-8 edge accelerators",
    detail:
      "Zero cloud dependency in the real-time path plus 50 ms takt_watch auto-respawn and 24/7 proactive cron monitoring.",
  },
];

const PROOFS = [
  {
    id: "Proof 1",
    title: "Flat Memory & 0 Hot-Path Malloc",
    metric: "84K -> 84K heap",
    detail: "pidin -p taktd mem completely unchanged before and after 10,000 inferences; 0 allocator symbols.",
    file: "docs/evidence/proof1_build_zeromalloc.log",
  },
  {
    id: "Proof 2",
    title: "Bare INT8 Compute Parity (No IPC)",
    metric: "743 ns (0.74 us) p50",
    detail: "0-diff across 4,600 dot vectors (AVX2/SSE4.1/Scalar) & 2,000 net vectors; 1,223 ns p99 (1.08M inf/s).",
    file: "docs/evidence/proof2_parity.log",
  },
  {
    id: "Proof 3",
    title: "End-to-End /dev/takt0 IPC & Trace",
    metric: "31 us p50 (2.1x lower)",
    detail: "CPU-0 Prio-60 drops IPC median 66 us -> 31 us; 124,644/124,644 LO shed + tracelogger trace.",
    file: "docs/evidence/proof3_kernel_trace.txt",
  },
  {
    id: "Proof 4",
    title: "Adversarial Guardrails & slog2",
    metric: "50 / 50 intercepted",
    detail: "25 continuous safe-set projections + 25 Simplex HAC switches verified in slog2info.",
    file: "docs/evidence/proof4_guardrails_50.log",
  },
  {
    id: "Proof 5",
    title: "Capability SHM & UID ACLs",
    metric: "EACCES (13) / EPERM (1)",
    detail: "UID 1000 cross-client shm_open_handle() & unauthorized policy writes blocked by kernel credentials.",
    file: "docs/evidence/proof5_shm_acl_isolation.log",
  },
  {
    id: "Proof 6",
    title: "Mid-Flight Client slay -9",
    metric: "0 leaked SHM · 0 missed",
    detail: "io_close_ocb reclaims slot (1 -> 0) immediately while Priority-60 hits 120/120 beats.",
    file: "docs/evidence/proof6_client_slay.log",
  },
  {
    id: "Proof 7",
    title: "Server slay -9 & Respawn",
    metric: "ESRCH -> 50 ms respawn",
    detail: "Clients detect ESRCH -> safe state, takt_watch restarts taktd, reconnect succeeds cleanly.",
    file: "docs/evidence/proof7_server_esrch_respawn.log",
  },
];

export default function HomePage() {
  const { telemetry, highlightedSchematicNode, setHighlightedSchematicNode } = useTaktActions();
  const [expandedRole, setExpandedRole] = useState<string | null>(null);

  return (
    <div className="space-y-10">
      {/* HERO: CLEAR TWO-PLANE ARCHITECTURE */}
      <section className="panel p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
            <span className="rounded border border-[#10B981]/50 bg-[#10B981]/10 px-2.5 py-0.5 text-[#10B981]">
              LIVE QNX 8.0 PROOFS VERIFIED
            </span>
            <span className="rounded border border-[#222833] bg-[#090B0E] px-2.5 py-0.5 text-[#94A3B8]">
              Apache-2.0 · Zero Cross-OS Comparisons
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#06B6D4]">
            {VERIFIED_HOST_EVIDENCE.qnxUname}
          </span>
        </div>

        <h1 className="text-2xl font-bold tracking-tight text-[#E8EDF5] sm:text-4xl">
          Takt (<code className="text-[#06B6D4]">/dev/takt0</code>) — Deterministic AI Inference &amp; OS-Enforced Guardrails for QNX 8.0
        </h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#94A3B8] sm:text-base">
          Takt turns compiled ONNX INT8 models into a locked QNX OS 8.0 microkernel service, separating
          hard real-time physical control from untrusted agents and operator voice/MCP tooling.
        </p>

        {/* Honest Two-Plane Split + Latency Distinction */}
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <div className="rounded-[8px] border border-[#10B981]/35 bg-[#090B0E] p-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#10B981]">
              Plane A · Hard Real-Time Data Plane (QNX 8.0)
            </div>
            <div className="mt-2 font-mono text-xs text-[#E8EDF5]">
              Bare INT8 Compute: <strong>743 ns (0.74 us)</strong> · Full IPC + Guardrail: <strong>31 us</strong>
            </div>
            <p className="mt-1.5 text-xs text-[#94A3B8]">
              Zero-allocation strict C11 safety core (<code>takt_safety_c11.c</code>, verified bit-exact
              against <code>#![no_std] core_rust/</code>), capability SHM, and 50 ms watchdog recovery.
            </p>
          </div>

          <div className="rounded-[8px] border border-[#06B6D4]/35 bg-[#090B0E] p-4">
            <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#06B6D4]">
              Plane B · Operator Control Plane (Non-RT)
            </div>
            <div className="mt-2 font-mono text-xs text-[#E8EDF5]">
              AssemblyAI v3 Duplex Voice + <strong>takt-mcp</strong> + 24/7 Proactive Cron Ops
            </div>
            <p className="mt-1.5 text-xs text-[#94A3B8]">
              Controls live policies over <code>ws://127.0.0.1:8765</code> and MCP tools without ever
              placing cloud speech or LLM hops inside the QNX real-time control thread.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link
            href="/console"
            className="rounded border border-[#06B6D4] bg-[#06B6D4]/20 px-4 py-2 font-mono text-xs font-semibold text-[#E8EDF5] hover:bg-[#06B6D4]/30"
          >
            Open Control Console
          </Link>
          <Link
            href="/codelab"
            className="rounded border border-[#222833] bg-[#090B0E] px-4 py-2 font-mono text-xs text-[#E8EDF5] hover:border-[#06B6D4]"
          >
            25-Min QNX 8.0 Codelab
          </Link>
          <Link
            href="/paper"
            className="rounded border border-[#222833] bg-[#090B0E] px-4 py-2 font-mono text-xs text-[#E8EDF5] hover:border-[#06B6D4]"
          >
            Technical Whitepaper
          </Link>
        </div>
      </section>

      {/* PRECISION ENGINEERING SCHEMATIC SVG */}
      <section id="schematic">
        <TaktMicrokernelSchematicSVG
          highlightedId={highlightedSchematicNode}
          onSelectNode={setHighlightedSchematicNode}
        />
      </section>

      {/* CLOCKCYCLES OSCILLOSCOPE & SEPARATED LATENCIES */}
      <section>
        <ClockCyclesOscilloscopeSVG
          liveP50Ns={telemetry.p50Ns}
          liveP99Ns={telemetry.p99Ns}
          isLive={telemetry.connected}
        />
      </section>

      {/* ALL 7 LIVE QNX 8.0 QEMU PROOFS */}
      <section className="panel p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-2 pb-5">
          <div>
            <h2 className="text-xl font-bold text-[#E8EDF5]">
              7 Live QNX OS 8.0 Verification Proofs
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Captured verbatim on {VERIFIED_HOST_EVIDENCE.environment} via <code>scripts/verify.sh</code> and <code>tracelogger</code>.
            </p>
          </div>
          <Link href="/paper" className="font-mono text-xs text-[#06B6D4] hover:underline">
            Full Whitepaper &amp; LaTeX ›
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PROOFS.map((p) => (
            <div key={p.id} className="rounded-[8px] border border-[#222833] bg-[#090B0E] p-4">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <span className="text-[#06B6D4]">{p.id}</span>
                <span className="text-[#10B981] font-semibold">{p.metric}</span>
              </div>
              <div className="mt-2 text-sm font-semibold text-[#E8EDF5]">{p.title}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{p.detail}</p>
              <div className="mt-3 font-mono text-[10px] text-[#64748B]">{p.file}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 3 ENGINEERS & 4 COMMERCIAL VERTICALS */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="panel p-6 lg:col-span-5">
          <h2 className="text-lg font-bold text-[#E8EDF5]">Built for Three QNX Roles</h2>
          <div className="mt-4 space-y-3">
            {TEAM_WORKFLOWS.map((w) => {
              const open = expandedRole === w.role;
              return (
                <div key={w.role} className="rounded-[8px] border border-[#222833] bg-[#090B0E] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[#E8EDF5]">{w.role}</div>
                    <button
                      type="button"
                      onClick={() => setExpandedRole(open ? null : w.role)}
                      className="rounded border border-[#222833] bg-[#11151B] px-2 py-0.5 font-mono text-[11px] text-[#06B6D4]"
                    >
                      {open ? "Hide" : "CLI"}
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-[#94A3B8]">{w.summary}</p>
                  {open && (
                    <div className="mt-3 space-y-2 border-t border-[#222833] pt-2.5">
                      <div className="text-[11px] text-[#E8EDF5]">{w.detail}</div>
                      <pre className="overflow-x-auto rounded bg-[#11151B] p-2 font-mono text-[11px] text-[#10B981]">
                        {w.cmd}
                      </pre>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="panel p-6 lg:col-span-7">
          <h2 className="text-lg font-bold text-[#E8EDF5]">4 Target QNX 8.0 Verticals</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Pre-certification R&amp;D reference architecture for consolidated Physical AI hardware.
          </p>
          <div className="mt-4 divide-y divide-[#222833]">
            {VERTICALS.map((v) => (
              <div key={v.name} className="py-3.5 first:pt-1 last:pb-0">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-[#E8EDF5]">{v.name}</span>
                  <span className="font-mono text-[11px] text-[#06B6D4]">{v.ecosystems}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{v.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[#222833] pt-6 text-xs text-[#64748B]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span>
            Timing disclosure: Captured on QNX OS 8.0 QEMU (/dev/kvm, 2,894.6 MHz TSC). Internal QNX
            8.0 benchmarks only (zero cross-OS comparisons).
          </span>
          <a
            href="https://github.com/vaibhav4046/takt"
            target="_blank"
            rel="noreferrer"
            className="font-mono text-[#06B6D4] hover:underline"
          >
            github.com/vaibhav4046/takt (Apache-2.0)
          </a>
        </div>
      </footer>
    </div>
  );
}
